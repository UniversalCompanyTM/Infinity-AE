// Simulation Phase — adapters for legitimate local CLI executables
// (AutoDock Vina, Open Babel). Nothing is downloaded or bundled here; if the
// executable is absent the adapter fails with an install hint.

import fs from "node:fs";
import { defineEngineAdapter } from "../engines.js";
import { AdapterError, execProcess, findUserScriptExecutable, probeExecutable } from "./runner.js";

/**
 * Resolve an external executable in this order: explicit opts.command ->
 * env var (AE_VINA / AE_OBABEL) -> Python user Scripts dir (for legit pip
 * console scripts such as obabel.exe) -> bare name on PATH.
 */
async function resolveExecutable(defaultName, envName, opts = {}) {
  if (typeof opts.command === "string" && opts.command.trim()) return opts.command.trim();
  const envValue = process.env[envName];
  if (typeof envValue === "string" && envValue.trim()) return envValue.trim();
  const userScript = await findUserScriptExecutable(defaultName, { python: opts.python, timeoutMs: 5000 });
  if (userScript) return userScript;
  return defaultName;
}

function requirePath(value, label, hint = null) {
  if (typeof value !== "string" || !value.trim()) {
    throw new AdapterError("missing required path: " + label, { code: "INVALID_PAYLOAD", hint });
  }
  if (!fs.existsSync(value)) {
    throw new AdapterError("input file not found for " + label + ": " + value, { code: "FILE_NOT_FOUND" });
  }
  return value;
}

function finiteNumber(value, label) {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    throw new AdapterError("missing/invalid numeric field: " + label, { code: "INVALID_PAYLOAD" });
  }
  return n;
}

function vec3(value, label) {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new AdapterError(label + " must be [x, y, z]", { code: "INVALID_PAYLOAD" });
  }
  return value.map((v, i) => finiteNumber(v, label + "[" + i + "]"));
}

export const vinaAdapter = defineEngineAdapter({
  engineId: "autodock-vina",
  stages: ["docking"],
  call: async (payload = {}, opts = {}) => {
    const command = await resolveExecutable("vina", "AE_VINA", opts);
    const receptorPath = requirePath(payload.receptorPath, "receptorPath (PDBQT)");
    const ligandPath = requirePath(payload.ligandPath, "ligandPath (PDBQT)");
    if (typeof payload.outPath !== "string" || !payload.outPath.trim()) {
      throw new AdapterError("missing required path: outPath", { code: "INVALID_PAYLOAD" });
    }
    const center = vec3(payload.center, "center");
    const size = vec3(payload.size, "size");
    const exhaustiveness = Math.trunc(finiteNumber(payload.exhaustiveness ?? 8, "exhaustiveness"));
    const cpu = Math.trunc(finiteNumber(payload.cpu ?? 0, "cpu"));
    if (exhaustiveness < 1 || exhaustiveness > 64) {
      throw new AdapterError("exhaustiveness must be in [1, 64]", { code: "INVALID_PAYLOAD" });
    }
    const args = [
      "--receptor", receptorPath,
      "--ligand", ligandPath,
      "--center_x", String(center[0]),
      "--center_y", String(center[1]),
      "--center_z", String(center[2]),
      "--size_x", String(size[0]),
      "--size_y", String(size[1]),
      "--size_z", String(size[2]),
      "--exhaustiveness", String(exhaustiveness),
      "--out", payload.outPath,
    ];
    if (payload.seed != null) args.push("--seed", String(Math.trunc(finiteNumber(payload.seed, "seed"))));
    if (cpu > 0) args.push("--cpu", String(cpu));
    if (payload.verbosity != null) args.push("--verbosity", String(Math.trunc(finiteNumber(payload.verbosity, "verbosity"))));

    const res = await execProcess(command, args, {
      timeoutMs: opts.timeoutMs ?? 15 * 60 * 1000,
      cwd: opts.cwd,
      maxOutputBytes: 4 * 1024 * 1024,
    });
    if (res.spawnError) {
      throw new AdapterError("AutoDock Vina executable not found: " + command, {
        engineId: "autodock-vina", code: "ENGINE_UNAVAILABLE",
        hint: "Install AutoDock Vina from its official open-source release (https://github.com/ccsb-scripps/AutoDock-Vina/releases) and put vina on PATH or set AE_VINA. Prepare receptor/ligand PDBQT files with a legitimate tool such as AutoDockTools or Open Babel.",
      });
    }
    if (res.timedOut) {
      throw new AdapterError("AutoDock Vina timed out", { engineId: "autodock-vina", code: "TIMEOUT" });
    }
    if (!res.ok) {
      throw new AdapterError("AutoDock Vina failed (exit " + res.code + "): " + (res.stderr || res.stdout || "").trim().slice(0, 600), {
        engineId: "autodock-vina", code: "ENGINE_FAILED",
      });
    }
    const text = (res.stdout || "") + "\n" + (res.stderr || "");
    const affinityMatch = text.match(/^\s*1\s+(-?\d+(?:\.\d+)?)/m);
    const outExists = fs.existsSync(payload.outPath);
    return {
      method: "AutoDock Vina (local executable)",
      bestAffinityKcalMol: affinityMatch ? Number(affinityMatch[1]) : null,
      outPath: payload.outPath,
      outExists,
      stdoutTail: (res.stdout || "").slice(-2000),
      stderrTail: (res.stderr || "").slice(-1000),
    };
  },
  probe: async (opts = {}) => {
    const command = await resolveExecutable("vina", "AE_VINA", opts);
    const probe = await probeExecutable(command, ["--version"], { timeoutMs: 5000 });
    if (!probe.available && !opts.command && !process.env.AE_VINA) {
      probe.hint = "Install AutoDock Vina from its official open-source release (https://github.com/ccsb-scripps/AutoDock-Vina/releases), put it on PATH or set AE_VINA. This pip index has no binary wheel for Python 3.12.";
    }
    return probe;
  },
});

export const openbabelAdapter = defineEngineAdapter({
  engineId: "openbabel",
  stages: ["ingest", "generate"],
  call: async (payload = {}, opts = {}) => {
    const command = await resolveExecutable("obabel", "AE_OBABEL", opts);
    if (typeof payload.outPath !== "string" || !payload.outPath.trim()) {
      throw new AdapterError("missing required path: outPath", { code: "INVALID_PAYLOAD" });
    }
    let inputArgs;
    if (typeof payload.smiles === "string" && payload.smiles.trim()) {
      inputArgs = ["-:" + payload.smiles.trim()];
    } else if (typeof payload.inputPath === "string" && payload.inputPath.trim()) {
      inputArgs = [requirePath(payload.inputPath, "inputPath")];
    } else {
      throw new AdapterError("provide either smiles or inputPath", { code: "INVALID_PAYLOAD" });
    }
    const extra = [];
    if (payload.gen3d === true) extra.push("--gen3d");
    if (Array.isArray(payload.args)) {
      for (const a of payload.args) {
        if (typeof a !== "string") throw new AdapterError("payload.args must contain only strings", { code: "INVALID_PAYLOAD" });
        extra.push(a);
      }
    }
    const args = [...inputArgs, "-O", payload.outPath, ...extra];
    const res = await execProcess(command, args, {
      timeoutMs: opts.timeoutMs ?? 120000,
      cwd: opts.cwd,
      maxOutputBytes: 2 * 1024 * 1024,
    });
    if (res.spawnError) {
      throw new AdapterError("Open Babel executable not found: " + command, {
        engineId: "openbabel", code: "ENGINE_UNAVAILABLE",
        hint: "Install the legitimate open-source Open Babel from https://openbabel.org/ or conda-forge, then put obabel on PATH or set AE_OBABEL.",
      });
    }
    if (res.timedOut) throw new AdapterError("Open Babel timed out", { engineId: "openbabel", code: "TIMEOUT" });
    if (!res.ok) {
      throw new AdapterError("Open Babel failed (exit " + res.code + "): " + (res.stderr || res.stdout || "").trim().slice(0, 600), {
        engineId: "openbabel", code: "ENGINE_FAILED",
      });
    }
    return {
      method: "Open Babel (local executable)",
      outPath: payload.outPath,
      outExists: fs.existsSync(payload.outPath),
      stdoutTail: (res.stdout || "").slice(-1500),
      stderrTail: (res.stderr || "").slice(-1000),
    };
  },
  probe: async (opts = {}) => {
    const command = await resolveExecutable("obabel", "AE_OBABEL", opts);
    const probe = await probeExecutable(command, ["-V"], { timeoutMs: 5000 });
    if (!probe.available && !opts.command && !process.env.AE_OBABEL) {
      probe.hint = "Install the legitimate open-source Open Babel (openbabel-wheel on PyPI, or conda-forge / https://openbabel.org), or set AE_OBABEL.";
    }
    return probe;
  },
});

export default { vinaAdapter, openbabelAdapter };
