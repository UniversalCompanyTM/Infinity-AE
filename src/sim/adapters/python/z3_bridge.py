"""Z3 bridge for Infinity A+ (local, open-source).

Actions:
  probe           -> Z3 version
  schedule_dosing -> SMT feasibility + witness for integer dosing times with
                     a minimum spacing constraint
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
    action = payload.get("action", "probe")
    try:
        import z3
    except Exception as exc:  # pragma: no cover - depends on local install
        raise MissingDependency(
            "Z3 is not installed in this Python environment (" + str(exc) + ")",
            "Install the legitimate open-source wheel: python -m pip install z3-solver",
        )

    if action == "probe":
        return {"installed": True, "version": z3.get_version_string(), "method": "Z3 SMT solver"}

    if action != "schedule_dosing":
        raise ValueError("unknown action: " + str(action))

    horizon = int(payload.get("horizonHours", 672))
    required = int(payload.get("requiredDoses", 1))
    min_spacing = int(payload.get("minSpacingHours", 0))
    max_doses = int(payload.get("maxDoses", required))
    first_at_zero = bool(payload.get("firstDoseAtZero", True))
    if horizon < 0 or required < 1 or min_spacing < 0 or max_doses < 1:
        raise ValueError("invalid schedule constraints")
    if required > max_doses:
        return {
            "feasible": False,
            "reason": "requiredDoses exceeds maxDoses",
            "scheduleHours": [],
            "version": z3.get_version_string(),
            "method": "Z3 Solver over integer dose times",
        }

    solver = z3.Solver()
    doses = [z3.Int("d" + str(i)) for i in range(required)]
    for i, d in enumerate(doses):
        solver.add(d >= 0, d <= horizon)
        if i > 0:
            solver.add(d - doses[i - 1] >= min_spacing)
    if first_at_zero:
        solver.add(doses[0] == 0)
    if max_doses == 1 and required == 1:
        solver.add(doses[0] == 0)

    status = solver.check()
    if status == z3.sat:
        model = solver.model()
        schedule = [int(model.evaluate(d).as_long()) for d in doses]
        return {
            "feasible": True,
            "scheduleHours": schedule,
            "solverStatus": "sat",
            "version": z3.get_version_string(),
            "method": "Z3 Solver over integer dose times",
        }
    return {
        "feasible": False,
        "reason": "constraints unsatisfiable",
        "solverStatus": str(status),
        "scheduleHours": [],
        "version": z3.get_version_string(),
        "method": "Z3 Solver over integer dose times",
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
