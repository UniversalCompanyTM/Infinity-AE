// Simulation Phase — concrete local adapters for legitimate open-source tools.
// ----------------------------------------------------------------------------
// Each adapter invokes a tool the user has installed locally (Python packages
// from PyPI or local executables). No dependency is bundled or downloaded here.
// Availability is probed explicitly and reported honestly; a missing tool
// throws an AdapterError with an install hint instead of silently falling back.

import { createEngineRegistry, defineEngineAdapter } from "../engines.js";
import { probePythonBridge, runPythonBridge } from "./runner.js";
import { vinaAdapter, openbabelAdapter } from "./binary.js";

function pythonAdapter(engineId, script, defaults = {}, timeoutMs = 60000) {
  return defineEngineAdapter({
    engineId,
    call: (payload = {}, opts = {}) => runPythonBridge(engineId, script, { ...defaults, ...payload }, {
      timeoutMs: opts.timeoutMs ?? timeoutMs,
      python: opts.python,
    }),
    probe: (opts = {}) => probePythonBridge(engineId, script, { timeoutMs: opts.timeoutMs ?? 30000 }),
  });
}

export const rdkitAdapter = pythonAdapter("rdkit", "rdkit_bridge.py", { action: "descriptors" }, 60000);
export const scipyAdapter = pythonAdapter("scipy", "scipy_bridge.py", { action: "solve_oral_pk" }, 60000);
export const sympyAdapter = pythonAdapter("sympy", "sympy_bridge.py", { action: "verify_pk_analytic" }, 60000);
export const z3Adapter = pythonAdapter("z3", "z3_bridge.py", { action: "schedule_dosing" }, 30000);
export const pyscfAdapter = pythonAdapter("pyscf", "pyscf_bridge.py", { action: "hf_energy" }, 180000);

export const CORE_ADAPTERS = Object.freeze({
  rdkit: rdkitAdapter,
  scipy: scipyAdapter,
  sympy: sympyAdapter,
  z3: z3Adapter,
  pyscf: pyscfAdapter,
  "autodock-vina": vinaAdapter,
  openbabel: openbabelAdapter,
});

export const CORE_ADAPTER_IDS = Object.freeze(Object.keys(CORE_ADAPTERS));

/** Build a registry containing every implemented open-source adapter. */
export function createDefaultAdapterRegistry() {
  return createEngineRegistry(Object.values(CORE_ADAPTERS));
}

/** Probe each registered adapter and report availability honestly. */
export async function probeAdapterRegistry(registry, opts = {}) {
  const out = [];
  for (const adapter of registry.list()) {
    let probe;
    if (typeof adapter.probe === "function") {
      try {
        probe = await adapter.probe(opts);
      } catch (err) {
        probe = { available: false, version: null, error: err?.message ?? String(err), hint: err?.hint ?? null };
      }
    } else {
      probe = { available: true, version: "no probe declared" };
    }
    out.push({
      engineId: adapter.engineId,
      label: adapter.label,
      stages: [...adapter.stages],
      tier: adapter.tier,
      binding: adapter.describe().binding,
      available: !!probe.available,
      version: probe.version ?? null,
      error: probe.error ?? null,
      hint: probe.hint ?? null,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// High-level convenience calls used by the simulation phase and tests.
// ---------------------------------------------------------------------------

export async function rdkitDescriptors(smilesList, opts = {}) {
  const registry = opts.registry ?? createDefaultAdapterRegistry();
  const out = await registry.get("rdkit").call(
    { action: "descriptors", smilesList },
    { timeoutMs: opts.timeoutMs, python: opts.python },
  );
  return out;
}

export async function scipyOralPK(params, opts = {}) {
  const registry = opts.registry ?? createDefaultAdapterRegistry();
  return registry.get("scipy").call(
    { action: "solve_oral_pk", ...params },
    { timeoutMs: opts.timeoutMs, python: opts.python },
  );
}

export async function sympyVerifyPkAnalytic(opts = {}) {
  const registry = opts.registry ?? createDefaultAdapterRegistry();
  return registry.get("sympy").call({ action: "verify_pk_analytic" }, { timeoutMs: opts.timeoutMs, python: opts.python });
}

export async function z3ScheduleDosing(params, opts = {}) {
  const registry = opts.registry ?? createDefaultAdapterRegistry();
  return registry.get("z3").call(
    { action: "schedule_dosing", ...params },
    { timeoutMs: opts.timeoutMs, python: opts.python },
  );
}

export async function pyscfHartreeFock(params, opts = {}) {
  const registry = opts.registry ?? createDefaultAdapterRegistry();
  return registry.get("pyscf").call(
    { action: "hf_energy", ...params },
    { timeoutMs: opts.timeoutMs ?? 180000, python: opts.python },
  );
}

export async function runVinaDocking(params, opts = {}) {
  const registry = opts.registry ?? createDefaultAdapterRegistry();
  return registry.get("autodock-vina").call(params, opts);
}

export async function openbabelConvert(params, opts = {}) {
  const registry = opts.registry ?? createDefaultAdapterRegistry();
  return registry.get("openbabel").call(params, opts);
}

export default {
  CORE_ADAPTERS, CORE_ADAPTER_IDS, createDefaultAdapterRegistry, probeAdapterRegistry,
  rdkitDescriptors, scipyOralPK, sympyVerifyPkAnalytic, z3ScheduleDosing, pyscfHartreeFock,
  runVinaDocking, openbabelConvert,
};
