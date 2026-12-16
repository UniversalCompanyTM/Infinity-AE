"""SciPy / NumPy bridge for Infinity A+ (local, open-source).

Actions:
  probe          -> versions of NumPy and SciPy
  solve_oral_pk  -> numerical ODE solution of a one-compartment PK model
                    (oral first-order absorption or IV bolus, repeated doses)

The ODE is solved with scipy.integrate.solve_ivp (LSODA) and is an
independent numerical check of the analytic curve in admet-pkpd.js.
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


def _num(payload, key, default=None):
    value = payload.get(key, default)
    if value is None:
        raise ValueError("missing required numeric field: " + key)
    out = float(value)
    if out != out or out in (float("inf"), float("-inf")):
        raise ValueError("field must be finite: " + key)
    return out


def handle(payload):
    action = payload.get("action", "probe")
    try:
        import numpy as np
        import scipy
        from scipy.integrate import solve_ivp, trapezoid
    except Exception as exc:  # pragma: no cover - depends on local install
        raise MissingDependency(
            "NumPy/SciPy are not installed in this Python environment (" + str(exc) + ")",
            "Install the legitimate open-source wheels: python -m pip install numpy scipy",
        )

    if action == "probe":
        return {
            "installed": True,
            "version": "numpy " + np.__version__ + " / scipy " + scipy.__version__,
            "numpy": np.__version__,
            "scipy": scipy.__version__,
        }

    if action != "solve_oral_pk":
        raise ValueError("unknown action: " + str(action))

    is_iv = bool(payload.get("isIV", False))
    dose_mg = _num(payload, "doseAmountMg")
    if dose_mg <= 0:
        raise ValueError("doseAmountMg must be > 0")
    f_bio = _num(payload, "F", 1.0)
    free_fraction = _num(payload, "freeFraction", 1.0)
    ke = _num(payload, "kePerH")
    if ke <= 0:
        raise ValueError("kePerH must be > 0")
    ka = _num(payload, "kaPerH", 0.0 if is_iv else 1.0)
    if not is_iv and ka <= 0:
        raise ValueError("kaPerH must be > 0 for oral dosing")
    vd_l = _num(payload, "vdL")
    if vd_l <= 0:
        raise ValueError("vdL must be > 0")
    horizon = int(payload.get("horizonHours", 672))
    if horizon < 0 or horizon > 24 * 365:
        raise ValueError("horizonHours out of range")
    schedule_raw = payload.get("scheduleHours", [0])
    if not isinstance(schedule_raw, list):
        raise ValueError("scheduleHours must be a list")
    dose_counts = {}
    for s in schedule_raw:
        val = float(s)
        if val != int(val):
            raise ValueError("scheduleHours must contain integer hours")
        hour = int(val)
        if hour < 0 or hour > horizon:
            raise ValueError("dose time outside [0, horizon]: " + str(hour))
        dose_counts[hour] = dose_counts.get(hour, 0) + 1
    if not dose_counts:
        raise ValueError("scheduleHours must contain at least one dose")
    schedule = sorted(dose_counts)

    # State y = [A_gi (mg), A_c (mg)].
    # IV bolus: dose enters central compartment directly.
    # Oral: dose enters GI compartment and is absorbed at rate ka.
    if is_iv:
        def rhs(_t, y):
            return [0.0, -ke * y[1]]
    else:
        def rhs(_t, y):
            return [-ka * y[0], ka * y[0] - ke * y[1]]

    hourly_free = [0.0] * (horizon + 1)
    y = np.array([0.0, 0.0], dtype=float)
    t0 = 0
    total_nfev = 0
    segments = 0
    while t0 <= horizon:
        if t0 in dose_counts:
            dose_total = dose_mg * f_bio * dose_counts[t0]
            if is_iv:
                y[1] += dose_total
            else:
                y[0] += dose_total
        next_doses = [s for s in schedule if s > t0]
        t_end = min(next_doses[0], horizon) if next_doses else horizon
        if t_end == t0:
            hourly_free[t0] = max(0.0, float(y[1] / vd_l * free_fraction))
            if t0 == horizon:
                break
        if t_end > t0:
            t_eval = np.arange(t0, t_end + 1, 1.0, dtype=float)
            sol = solve_ivp(rhs, (float(t0), float(t_end)), y, method="LSODA", t_eval=t_eval, rtol=1e-8, atol=1e-10)
            if not sol.success:
                raise RuntimeError("solve_ivp failed: " + str(sol.message))
            total_nfev += int(sol.nfev)
            segments += 1
            for i, t in enumerate(sol.t):
                hourly_free[int(t)] = max(0.0, float(sol.y[1, i] / vd_l * free_fraction))
            y = np.array(sol.y[:, -1], dtype=float)
        if t_end == horizon:
            break
        t0 = t_end

    arr = np.asarray(hourly_free, dtype=float)
    idx = int(np.argmax(arr))
    auc = float(trapezoid(arr, dx=1.0))
    return {
        "hourlyFree": [round(float(v), 8) for v in hourly_free],
        "cmaxFreeMgL": round(float(arr[idx]), 8),
        "tmaxH": idx,
        "aucFreeMgLh": round(auc, 6),
        "method": "SciPy " + scipy.__version__ + " solve_ivp (LSODA)",
        "segments": segments,
        "nfev": total_nfev,
        "version": "numpy " + np.__version__ + " / scipy " + scipy.__version__,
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
