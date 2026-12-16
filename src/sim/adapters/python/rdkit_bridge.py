"""RDKit bridge for Infinity A+ (local, open-source).

Reads one JSON payload from stdin, writes one JSON object to stdout.
Actions:
  probe                             -> RDKit version
  descriptors / validate            -> sanitise SMILES + real RDKit descriptors
"""

import json
import sys


class MissingDependency(Exception):
    def __init__(self, message, hint):
        super().__init__(message)
        self.hint = hint


def emit(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def handle(payload):
    action = payload.get("action", "descriptors")
    try:
        import rdkit
        from rdkit import Chem, RDLogger
        from rdkit.Chem import Crippen, Descriptors, QED, rdMolDescriptors
    except Exception as exc:  # pragma: no cover - depends on local install
        raise MissingDependency(
            "RDKit is not installed in this Python environment (" + str(exc) + ")",
            "Install the legitimate open-source RDKit wheel: python -m pip install rdkit",
        )

    RDLogger.DisableLog("rdApp.*")
    if action == "probe":
        return {
            "installed": True,
            "version": rdkit.__version__,
            "method": "RDKit descriptors (local executable library)",
        }

    if action not in ("descriptors", "validate"):
        raise ValueError("unknown action: " + str(action))

    if "smilesList" in payload:
        smiles_list = payload.get("smilesList") or []
    else:
        smiles_list = [payload.get("smiles")]
    if not isinstance(smiles_list, list):
        raise ValueError("smilesList must be a list")

    results = []
    for smiles in smiles_list:
        if not isinstance(smiles, str) or not smiles.strip():
            results.append({"smiles": smiles, "valid": False, "error": "empty or non-string SMILES"})
            continue
        mol = Chem.MolFromSmiles(smiles)
        if mol is None:
            results.append({"smiles": smiles, "valid": False, "error": "RDKit could not parse/sanitise SMILES"})
            continue
        results.append({
            "smiles": smiles,
            "valid": True,
            "canonicalSmiles": Chem.MolToSmiles(mol, isomericSmiles=True),
            "formula": rdMolDescriptors.CalcMolFormula(mol),
            "descriptors": {
                "mw": round(float(Descriptors.MolWt(mol)), 4),
                "logP": round(float(Crippen.MolLogP(mol)), 4),
                "tpsa": round(float(rdMolDescriptors.CalcTPSA(mol)), 4),
                "hbd": int(rdMolDescriptors.CalcNumHBD(mol)),
                "hba": int(rdMolDescriptors.CalcNumHBA(mol)),
                "rotatableBonds": int(rdMolDescriptors.CalcNumRotatableBonds(mol)),
                "ringCount": int(rdMolDescriptors.CalcNumRings(mol)),
                "aromaticRings": int(rdMolDescriptors.CalcNumAromaticRings(mol)),
                "heavyAtoms": int(mol.GetNumHeavyAtoms()),
                "fractionCsp3": round(float(rdMolDescriptors.CalcFractionCSP3(mol)), 4),
                "qed": round(float(QED.qed(mol)), 4),
            },
        })
    return {
        "version": rdkit.__version__,
        "method": "RDKit " + rdkit.__version__ + " descriptors",
        "results": results,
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
