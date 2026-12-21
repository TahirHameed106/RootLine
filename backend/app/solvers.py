from math import copysign, isfinite, log

from .equations import Model


METHODS = {
    "bisection": "Bisection",
    "regula_falsi": "Regula Falsi",
    "fixed_point": "Fixed-Point Iteration",
    "newton": "Newton–Raphson",
    "secant": "Secant",
    "hybrid": "Bisection–Newton",
}
THRESHOLDS = (1e-3, 1e-6, 1e-9)


def opposite(a, b):
    return copysign(1, a) != copysign(1, b)


def reference_root(model):
    left, right = model.bracket
    fl, fr = model.f(left), model.f(right)
    if fl == 0:
        return left
    if fr == 0:
        return right
    if not opposite(fl, fr):
        raise ValueError("Could not bracket the physical reference root.")
    for _ in range(200):
        middle = left + (right - left) / 2
        fm = model.f(middle)
        if fm == 0:
            return middle
        if middle in (left, right):
            return min((left, right), key=lambda x: abs(model.f(x)))
        if opposite(fl, fm):
            right = middle
        else:
            left, fl = middle, fm
    return left + (right - left) / 2


def slope(function, domain, x):
    h = 1e-6 * max(abs(x), 0.001)
    for _ in range(12):
        left, right = x - h, x + h
        if left != right and domain(left) and domain(right):
            return (function(right) - function(left)) / (right - left)
        h /= 2
    raise ValueError("Cannot estimate a derivative inside the domain.")


def stopping(residual, step, x, tolerance):
    return residual == 0 or (
        abs(residual) <= tolerance and step <= tolerance * max(1, abs(x))
    )


def solve(model: Model, method, bracket, starts, tolerance, max_iterations, reference):
    rows = []
    warnings = []
    x = residual = None
    failure = "iteration_limit"
    counts = {str(value): None for value in THRESHOLDS}
    errors = []

    def value(point):
        if not isfinite(point) or not model.domain(point):
            raise ValueError("Estimate left the equation's domain.")
        result = model.f(point)
        if not isfinite(result):
            raise ValueError("Equation returned a non-finite residual.")
        return result

    def derivative(point):
        return model.derivative(point) if model.derivative else slope(model.f, model.domain, point)

    def record(n, current, fc, following, fn, width):
        error = abs(following - reference)
        if reference:
            error = error / abs(reference) * 100
        if not isfinite(error):
            error = None
        step = min(abs(following - current), width)
        rows.append(dict(n=n, x_n=current, f_x_n=fc, x_next=following,
                         f_x_next=fn, true_error=error))
        errors.append(error)
        for threshold in THRESHOLDS:
            if counts[str(threshold)] is None and stopping(fn, step, following, threshold):
                counts[str(threshold)] = n
        return stopping(fn, step, following, tolerance)

    try:
        bracketed = method in ("bisection", "regula_falsi", "hybrid")
        left, right = bracket
        previous, x = starts
        if bracketed:
            if left >= right:
                raise ValueError("Bracket endpoints must be in ascending order.")
            fl, fr = value(left), value(right)
            if fl == 0 or fr == 0:
                x = left if fl == 0 else right
                record(0, x, 0, x, 0, 0)
                residual, failure = 0, None
            elif not opposite(fl, fr):
                raise ValueError("Bracket endpoints must straddle a root.")
            else:
                x = left + (right - left) / 2
        elif method != "secant":
            x = previous
        if method == "fixed_point":
            value(x)
            if abs(slope(model.fixed, model.domain, x)) >= 1:
                warnings.append("The fixed-point slope has magnitude at least one at the starting value.")
        if failure is not None:
            residual = value(x)
            fp = value(previous) if method == "secant" else None
            if residual == 0:
                record(0, x, 0, x, 0, 0)
                failure = None
        for n in range(1, max_iterations + 1):
            if failure is None:
                break
            width = right - left if bracketed else float("inf")
            if method == "regula_falsi":
                following = left - fl / (fr - fl) * width
            elif method in ("bisection", "hybrid"):
                following = left + width / 2
                if method == "hybrid" and n > 4:
                    d = derivative(x)
                    if isfinite(d) and abs(d) > 1e-14:
                        candidate = x - residual / d
                        if left < candidate < right and model.domain(candidate):
                            following = candidate
            elif method == "fixed_point":
                following = model.fixed(x)
            elif method == "newton":
                d = derivative(x)
                if not isfinite(d) or abs(d) <= 1e-14:
                    raise ArithmeticError("Near-zero or non-finite derivative.")
                following = x - residual / d
            else:
                denominator = residual - fp
                if abs(denominator) <= 1e-15 * max(abs(residual), abs(fp)):
                    raise ArithmeticError("Secant residuals are indistinguishable.")
                following = x - residual / denominator * (x - previous)
            fn = value(following)
            # The first midpoint can equal the initialization; use the bracket width.
            current = left if bracketed and n == 1 else x
            fc = fl if bracketed and n == 1 else residual
            step_bracket = (left, right) if bracketed else None
            if bracketed:
                if opposite(fl, fn):
                    right, fr = following, fn
                else:
                    left, fl = following, fn
                width = right - left
            done = record(n, current, fc, following, fn, width)
            if step_bracket:
                rows[-1]["a"], rows[-1]["b"] = step_bracket
            previous, fp, x, residual = x, residual, following, fn
            if done:
                failure = None
    except ArithmeticError as exc:
        failure = "numerical_breakdown"
        warnings.append(str(exc))
    except ValueError as exc:
        failure = "invalid_input" if not rows else "domain_error"
        warnings.append(str(exc))

    order = None
    for first, second, third in reversed(list(zip(errors, errors[1:], errors[2:]))):
        if first and second and third and 1e-13 < third < second < first:
            candidate = (log(third) - log(second)) / (log(second) - log(first))
            if isfinite(candidate):
                order = candidate
                break
    if failure is None and abs(x - reference) > max(10 * tolerance, 1e-10) * max(1, abs(reference)):
        warnings.append("The estimate differs from the selected reference root.")
    return dict(method=method, root=x if residual is not None else None,
                residual=residual, converged=failure is None, failure_type=failure,
                iterations=rows[-1]["n"] if rows else 0, order=order, warnings=warnings,
                error_unit="percent" if reference else "absolute", thresholds=counts, rows=rows)
