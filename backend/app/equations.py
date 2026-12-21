from dataclasses import dataclass
from math import isfinite, log10, pi, sin, cos, sqrt
from typing import Callable


Scalar = Callable[[float], float]
R = 8.314462618


@dataclass(frozen=True)
class Model:
    f: Scalar
    domain: Callable[[float], bool]
    bracket: tuple[float, float]
    derivative: Scalar | None = None
    fixed: Scalar | None = None


def parameter(label, unit, default, minimum, maximum):
    return dict(label=label, unit=unit, default=default, minimum=minimum, maximum=maximum)


def equation(name, field, formula, unknown, bracket, starts, parameters):
    return dict(name=name, field=field, formula=formula, unknown=unknown,
                bracket=bracket, starts=starts, parameters=parameters)


CATALOG = {
    "colebrook": equation("Colebrook–White", "Fluid mechanics",
        "1/√f + 2 log₁₀(ε/(3.7D) + 2.51/(Re√f)) = 0", "Darcy friction factor",
        [0.008, 0.1], [0.02, 0.03], {
            "diameter": parameter("Pipe diameter", "m", 0.1, 0.001, 100),
            "roughness": parameter("Absolute roughness", "m", 0.000045, 0, 1),
            "reynolds": parameter("Reynolds number", "", 100000, 4000, 1e10),
        }),
    "kepler": equation("Kepler", "Orbital mechanics", "E − e sin(E) − M = 0",
        "Eccentric anomaly (rad)", [0, pi], [1, 2], {
            "mean_anomaly": parameter("Mean anomaly", "rad", 1, -2*pi, 2*pi),
            "eccentricity": parameter("Eccentricity", "", 0.5, 0, 0.9999),
        }),
    "van_der_waals": equation("van der Waals", "Chemical engineering",
        "(P + a/V²)(V − b) = RT", "Molar volume (m³/mol)",
        [0.0001, 0.001], [0.00045, 0.0005], {
            "pressure": parameter("Pressure", "Pa", 5e6, 100, 1e9),
            "temperature": parameter("Temperature", "K", 300, 1, 5000),
            "a": parameter("Attraction constant", "Pa·m⁶/mol²", 0.364, 0, 10),
            "b": parameter("Excluded volume", "m³/mol", 4.267e-5, 1e-9, 0.01),
        }),
    "manning": equation("Manning", "Civil engineering",
        "Q = (1/n)(wy)[wy/(w + 2y)]²⁄³√S", "Flow depth (m)",
        [0.1, 5], [1, 2], {
            "discharge": parameter("Discharge", "m³/s", 10, 1e-6, 1e5),
            "width": parameter("Bottom width", "m", 5, 0.001, 1000),
            "roughness": parameter("Manning roughness", "", 0.013, 0.001, 0.2),
            "slope": parameter("Bed slope", "m/m", 0.001, 1e-8, 1),
        }),
}


def model_for(key, inputs):
    if key not in CATALOG:
        raise ValueError(f"Unknown equation: {key}")
    parameters = CATALOG[key]["parameters"]
    unknown = inputs.keys() - parameters.keys()
    if unknown:
        raise ValueError(f"Unknown parameters: {', '.join(sorted(unknown))}")
    p = {}
    for name, spec in parameters.items():
        value = inputs.get(name, spec["default"])
        if not isfinite(value) or not spec["minimum"] <= value <= spec["maximum"]:
            raise ValueError(f'{spec["label"]} must be between {spec["minimum"]} and {spec["maximum"]}.')
        p[name] = value

    if key == "colebrook":
        relative = p["roughness"] / p["diameter"]
        if relative > 0.05:
            raise ValueError("Relative roughness must be at most 0.05.")
        scale = 2.51 / p["reynolds"]
        def term(f):
            return relative / 3.7 + scale / sqrt(f)
        def fixed(f):
            return (-2 * log10(term(f))) ** -2
        model = Model(lambda f: 1 / sqrt(f) + 2 * log10(term(f)),
                      lambda f: f > 0, (1e-6, 1), fixed=fixed)
    elif key == "kepler":
        mean, eccentricity = p["mean_anomaly"], p["eccentricity"]
        model = Model(lambda e: e - eccentricity * sin(e) - mean, lambda _: True,
                      (mean - 1, mean + 1), lambda e: 1 - eccentricity * cos(e),
                      lambda e: mean + eccentricity * sin(e))
    elif key == "van_der_waals":
        pressure, thermal, attraction, excluded = p["pressure"], R * p["temperature"], p["a"], p["b"]
        def residual(v):
            return pressure * (v - excluded) / thermal + attraction * ((v - excluded) / v) / v / thermal - 1
        def derivative(v):
            return pressure / thermal + attraction * (2 * excluded / v - 1) / v**2 / thermal
        lower, upper = excluded, excluded + 2 * thermal / pressure
        # The rightmost turning point of the equivalent cubic separates its gas branch.
        coefficient = excluded + thermal / pressure
        discriminant = coefficient**2 - 3 * attraction / pressure
        if discriminant >= 0:
            turning = (coefficient + sqrt(discriminant)) / 3
            if lower < turning < upper and residual(turning) <= 0:
                lower = turning
        model = Model(residual, lambda v: v > excluded, (lower, upper), derivative,
                      lambda v: excluded + thermal / (pressure + attraction / v**2))
    else:
        q, width, n, slope = p["discharge"], p["width"], p["roughness"], p["slope"]
        scale = q * n / (width * sqrt(slope))
        def radius(y):
            return width / (width / y + 2)
        upper = max(width, 2 * scale / (width / 3)**(2/3))
        model = Model(lambda y: y * radius(y)**(2/3) / scale - 1,
                      lambda y: y > 0, (1e-18, upper),
                      fixed=lambda y: (q*n/sqrt(slope))**0.6 * (width+2*y)**0.4 / width)
    return model, p
