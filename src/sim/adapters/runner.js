// Simulation Phase — process runner for external engine adapters.
// ----------------------------------------------------------------------------
// Legitimate, local-only orchestration: adapters invoke open-source tools that
// the user has installed (Python packages or local executables). Nothing is
// downloaded or bundled here. Missing tools fail loudly with an install hint;
// the caller must explicitly choose the labelled in-repo surrogate instead.

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ADAPTER_ROOT = HERE;
export const PYTHON_BRIDGE_DIR = path.join(HERE, "python");

export class AdapterError extends Error {
  constructor(message, { engineId = null, code = "ADAPTER_ERROR", hint = null, cause = null } = {}) {
    super(message);
    this.name = "AdapterError";
    this.engineId = engineId;
    this.code = code;
    this.hint = hint;
    if (cause) this.cause = cause;
  }
}

export function pythonExecutable(opts = {}) {
  return opts.python ?? process.env.AE_PYTHON ?? "python";
}

/**
 * Run a child process without a shell (no injection) and collect stdout/stderr.
 * Resolves with a result object; never rejects for process errors.
 */
export function execProcess(command, args = [], opts = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(command, args, {
        cwd: opts.cwd,
        env: { ...process.env, ...(opts.env ?? {}) },
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
      });
    } catch (err) {
      resolve({ ok: false, code: null, signal: null, stdout: "", stderr: String(err?.message ?? err), timedOut: false, spawnError: true });
      return;
    }
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;
    const maxBytes = opts.maxOutputBytes ?? 8 * 1024 * 1024;
    const timer = opts.timeoutMs
      ? setTimeout(() => {
        timedOut = true;
        try { child.kill(); } catch { /* already gone */ }
      }, opts.timeoutMs)
      : null;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(result);
    };
    child.stdout?.setEncoding("utf8");
    child.stderr?.setEncoding("utf8");
    child.stdout?.on("data", (chunk) => {
      if (stdout.length < maxBytes) stdout += chunk;
    });
    child.stderr?.on("data", (chunk) => {
      if (stderr.length < maxBytes) stderr += chunk;
    });
    child.on("error", (err) => {
      finish({
        ok: false, code: null, signal: null, stdout, stderr: stderr || String(err?.message ?? err),
        timedOut, spawnError: true,
      });
    });
    child.on("close", (code, signal) => {
      finish({ ok: !timedOut && code === 0, code, signal, stdout, stderr, timedOut });
    });
    if (opts.input != null) {
      try { child.stdin.write(String(opts.input)); } catch { /* handled by error/close */ }
    }
    try { child.stdin.end(); } catch { /* handled by error/close */ }
  });
}

/** Probe a local executable without invoking a shell. */
export async function probeExecutable(command, args = ["--version"], opts = {}) {
  const res = await execProcess(command, args, { timeoutMs: opts.timeoutMs ?? 5000 });
  const text = (res.stdout || res.stderr || "").trim();
  return {
    available: res.ok && !res.spawnError,
    version: text ? text.split(/\r?\n/)[0].slice(0, 200) : null,
    code: res.code,
    error: res.ok ? null : (res.stderr || res.stdout || "executable not available").trim().slice(0, 400),
    timedOut: res.timedOut,
  };
}

function parseBridgeOutput(stdout) {
  const lines = String(stdout ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const obj = JSON.parse(lines[i]);
      if (obj && typeof obj === "object" && "ok" in obj) return obj;
    } catch { /* keep scanning */ }
  }
  return null;
}

/**
 * Invoke a Python bridge script with a JSON payload on stdin and JSON on stdout.
 * The bridges only call locally installed open-source Python packages.
 */
export async function runPythonBridge(engineId, script, payload = {}, opts = {}) {
  const scriptPath = path.join(PYTHON_BRIDGE_DIR, script);
  const command = pythonExecutable(opts);
  const res = await execProcess(command, ["-X", "utf8", scriptPath], {
    input: JSON.stringify(payload ?? {}),
    timeoutMs: opts.timeoutMs ?? 60000,
    maxOutputBytes: opts.maxOutputBytes ?? 8 * 1024 * 1024,
    env: opts.env,
  });
  const parsed = parseBridgeOutput(res.stdout);
  if (parsed && parsed.ok === false) {
    throw new AdapterError(parsed.error || "bridge reported an error", {
      engineId, code: parsed.code || "BRIDGE_ERROR", hint: parsed.hint ?? null,
    });
  }
  if (res.spawnError) {
    throw new AdapterError("could not launch Python (" + command + "): " + (res.stderr || "not found"), {
      engineId, code: "PYTHON_UNAVAILABLE",
      hint: "Install Python 3 from python.org or the Microsoft Store, or set AE_PYTHON to a Python executable.",
    });
  }
  if (res.timedOut) {
    throw new AdapterError("Python bridge timed out after " + (opts.timeoutMs ?? 60000) + " ms", {
      engineId, code: "TIMEOUT",
    });
  }
  if (!res.ok || !parsed || parsed.ok !== true) {
    const detail = parsed?.error || res.stderr?.trim()?.slice(0, 600) || res.stdout?.trim()?.slice(0, 300) || "no output";
    throw new AdapterError("bridge failed (exit " + res.code + "): " + detail, {
      engineId, code: parsed?.code || "BRIDGE_FAILED", hint: parsed?.hint ?? null,
    });
  }
  return parsed.result;
}

/** Probe a Python bridge for dependency availability without throwing. */
export async function probePythonBridge(engineId, script, opts = {}) {
  try {
    const result = await runPythonBridge(engineId, script, { action: "probe" }, { timeoutMs: opts.timeoutMs ?? 30000 });
    return { available: result?.installed !== false, version: result?.version ?? null, detail: result ?? null };
  } catch (err) {
    return {
      available: false,
      version: null,
      code: err?.code ?? "PROBE_FAILED",
      error: err?.message ?? String(err),
      hint: err?.hint ?? null,
    };
  }
}

/** Probe an executable adapter declared with a probe command. */
export async function probeBinary(probeCommand, probeArgs = ["--version"], opts = {}) {
  if (!probeCommand) return { available: false, version: null, error: "no probe command declared" };
  return probeExecutable(probeCommand, probeArgs, opts);
}

/**
 * Locate console scripts installed into the user's Python Scripts directory
 * (e.g. obabel.exe from the legitimate openbabel-wheel package) when they are
 * not on PATH. Returns null when Python is unavailable or the script is absent.
 */
export async function findUserScriptExecutable(basename, opts = {}) {
  const code = [
    "import os, sysconfig",
    "schemes = sysconfig.get_scheme_names()",
    "scheme = 'nt_user' if 'nt_user' in schemes else ('posix_user' if 'posix_user' in schemes else None)",
    "p = sysconfig.get_path('scripts', scheme) if scheme else None",
    "print(p if p and os.path.isdir(p) else '')",
  ].join("; ");
  const res = await execProcess(pythonExecutable(opts), ["-c", code], { timeoutMs: opts.timeoutMs ?? 5000 });
  if (!res.ok) return null;
  const dir = res.stdout.trim().split(/\r?\n/).pop()?.trim();
  if (!dir) return null;
  const candidates = process.platform === "win32"
    ? [basename + ".exe", basename + ".cmd", basename + ".bat"]
    : [basename];
  for (const name of candidates) {
    const candidate = path.join(dir, name);
    try {
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch { /* keep looking */ }
  }
  return null;
}
