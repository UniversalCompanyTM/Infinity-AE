"""SymPy bridge for Infinity A+ (local, open-source).

Actions:
  probe               -> SymPy version
  verify_pk_analytic  -> machine-check that the analytic one-compartment oral
                         PK curve satisfies its ODE and zero initial condition
  check_identity      -> simplify(lhs - rhs) for restricted mathematical input
"""

import json
import re
import sys


class MissingDependency(Exception):
    def __init__(self, message, hint):
        super().__init__(message)
        self.hint = hint


def emit(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


SAFE_EXPR = re.compile(r"^[0-9A-Za-z_+\-*/^() ]+$")


def _parse(expr, locals_map):
    import sympy as sp
    if not isinstance(expr, str) or not expr.strip():
        raise ValueError("expression must be a non-empty string")
    if not SAFE_EXPR.match(expr) or "__" in expr:
        raise ValueError("expression contains characters outside the restricted grammar")
    return sp.sympify(expr.replace("^", "**"), locals=locals_map, evaluate=True)


def handle(payload):
    action = payload.get("action", "probe")
    try:
        import sympy as sp
    except Exception as exc:  # pragma: no cover - depends on local install
        raise MissingDependency(
            "SymPy is not installed in this Python environment (" + str(exc) + ")",
            "Install the legitimate open-source wheel: python -m pip install sympy",
        )

    if action == "probe":
        return {"installed": True, "version": sp.__version__, "method": "SymPy symbolic engine"}

    if action == "verify_pk_analytic":
        t, ka, ke, F, D, Vd = sp.symbols("t ka ke F D Vd", positive=True)
        C = F * D * ka / (Vd * (ka - ke)) * (sp.exp(-ke * t) - sp.exp(-ka * t))
        ode_residual = sp.simplify(sp.diff(C, t) + ke * C - F * D * ka / Vd * sp.exp(-ka * t))
        initial = sp.simplify(C.subs(t, 0))
        verified = bool(ode_residual == 0 and initial == 0)
        return {
            "verified": verified,
            "odeResidual": str(ode_residual),
            "initialCondition": str(initial),
            "expression": str(C),
            "version": sp.__version__,
            "method": "SymPy simplify(diff(C,t) + ke*C - inputRate) and C(0)",
        }

    if action == "check_identity":
        x, y, z = sp.symbols("x y z")
        allowed = {
            "x": x, "y": y, "z": z, "pi": sp.pi, "E": sp.E,
            "sin": sp.sin, "cos": sp.cos, "tan": sp.tan, "exp": sp.exp,
            "log": sp.log, "sqrt": sp.sqrt,
        }
        lhs = _parse(payload.get("lhs"), allowed)
        rhs = _parse(payload.get("rhs"), allowed)
        residual = sp.simplify(lhs - rhs)
        verified = bool(residual == 0)
        return {
            "verified": verified,
            "residual": str(residual),
            "lhs": str(lhs),
            "rhs": str(rhs),
            "version": sp.__version__,
            "method": "SymPy simplify(lhs - rhs)",
        }

    raise ValueError("unknown action: " + str(action))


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
