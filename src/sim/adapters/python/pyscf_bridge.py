"""PySCF bridge for Infinity A+ (local, open-source).

Actions:
  probe     -> PySCF version
  hf_energy -> Hartree-Fock single-point energy for a small molecule/ion
"""

import json
import math
import re
import sys


class MissingDependency(Exception):
    def __init__(self, message, hint):
        super().__init__(message)
        self.hint = hint


def emit(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


ALLOWED_ELEMENTS = {
    "H", "He", "Li", "Be", "B", "C", "N", "O", "F", "Ne",
    "Na", "Mg", "Al", "Si", "P", "S", "Cl", "Ar",
}


def handle(payload):
    action = payload.get("action", "probe")
    try:
        import pyscf
        from pyscf import gto, scf
    except Exception as exc:  # pragma: no cover - depends on local install
        raise MissingDependency(
            "PySCF is not installed in this Python environment (" + str(exc) + ")",
            "Install the legitimate open-source wheel: python -m pip install pyscf",
        )

    if action == "probe":
        return {"installed": True, "version": pyscf.__version__, "method": "PySCF Hartree-Fock"}

    if action != "hf_energy":
        raise ValueError("unknown action: " + str(action))

    atoms = payload.get("atoms")
    if not isinstance(atoms, list) or not (1 <= len(atoms) <= 30):
        raise ValueError("atoms must be a list of 1..30 atoms")
    geometry = []
    for atom in atoms:
        if not isinstance(atom, dict):
            raise ValueError("each atom must be {symbol, x, y, z}")
        sym = str(atom.get("symbol", ""))
        if sym not in ALLOWED_ELEMENTS:
            raise ValueError("element not allowed in this bridge: " + sym)
        coords = []
        for k in ("x", "y", "z"):
            v = float(atom.get(k, 0.0))
            if not math.isfinite(v):
                raise ValueError("non-finite coordinate")
            coords.append(v)
        geometry.append([sym, coords[0], coords[1], coords[2]])

    basis = str(payload.get("basis", "sto-3g"))
    if not re.match(r"^[A-Za-z0-9_-]+$", basis):
        raise ValueError("invalid basis name")
    charge = int(payload.get("charge", 0))
    spin = int(payload.get("spin", 0))
    if spin < 0:
        raise ValueError("spin must be >= 0 (2S)")
    unit = str(payload.get("unit", "Angstrom"))
    if unit not in ("Angstrom", "Bohr"):
        raise ValueError("unit must be Angstrom or Bohr")

    mol = gto.M(
        atom=geometry,
        basis=basis,
        charge=charge,
        spin=spin,
        unit=unit,
        verbose=0,
        output=None,
    )
    if spin == 0:
        mf = scf.RHF(mol)
        method = "RHF"
    else:
        mf = scf.UHF(mol)
        method = "UHF"
    mf.conv_tol = float(payload.get("convTol", 1e-8))
    mf.max_cycle = int(payload.get("maxCycle", 100))
    energy = mf.kernel()
    if energy is None or not mf.converged:
        raise RuntimeError("SCF did not converge")
    hartree_to_kcal = 627.5094740631
    return {
        "converged": True,
        "eHartree": round(float(energy), 10),
        "eKcalMol": round(float(energy) * hartree_to_kcal, 6),
        "method": method + "/" + basis,
        "nBas": int(mol.nao_nr()),
        "nElectrons": int(mol.nelectron),
        "version": pyscf.__version__,
        "source": "PySCF " + pyscf.__version__,
    }


def main():
    try:
        raw = sys.stdin.read()
        payload = json.loads(raw) if raw.strip() else {}
        emit({"ok": True, "result": handle(payload)})
        return 0
    except MissingDependency as exc:
        emit({"ok": False, "code": "DEPENDENCY_MISSING", "error": str(exc), "hint": exc.hint})
        return 1
    except Exception as exc:
        emit({"ok": False, "code": "BRIDGE_ERROR", "error": type(exc).__name__ + ": " + str(exc)})
        return 1


if __name__ == "__main__":
    sys.exit(main())
