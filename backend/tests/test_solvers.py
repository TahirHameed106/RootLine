from math import sin

import pytest
from scipy.optimize import brentq

from backend.app.equations import CATALOG, Model, model_for
from backend.app.solvers import METHODS, reference_root, solve


@pytest.mark.parametrize("equation", CATALOG)
@pytest.mark.parametrize("method", METHODS)
def test_default_solvers_against_brent(equation, method):
    model, _ = model_for(equation, {})
    spec = CATALOG[equation]
    expected = brentq(model.f, *model.bracket, xtol=1e-14)
    reference = reference_root(model)
    assert reference == pytest.approx(expected, abs=1e-12)
    result = solve(model, method, spec["bracket"], spec["starts"], 1e-8, 300, reference)
    assert result["converged"], result["warnings"]
    assert abs(result["residual"]) <= 1e-8
    assert result["root"] == pytest.approx(expected, abs=1e-7)
    assert result["rows"][-1]["x_next"] == result["root"]


def test_endpoint_and_zero_reference():
    model, _ = model_for("kepler", {"mean_anomaly": 0})
    reference = reference_root(model)
    result = solve(model, "bisection", (0, 1), (1, 2), 1e-6, 15, reference)
    assert result["converged"] and result["iterations"] == 0
    assert result["error_unit"] == "absolute"
    assert result["rows"][0]["true_error"] == 0


def test_invalid_bracket_and_derivative_breakdown():
    model = Model(lambda x: x**3 - 1, lambda _: True, (0, 2), lambda x: 3 * x**2)
    invalid = solve(model, "bisection", (2, 3), (0, 2), 1e-6, 15, 1)
    assert invalid["failure_type"] == "invalid_input"
    breakdown = solve(model, "newton", (0, 2), (0, 2), 1e-6, 15, 1)
    assert breakdown["failure_type"] == "numerical_breakdown"
    assert breakdown["root"] == 0


def test_numerical_derivative_and_iteration_limit():
    model = Model(lambda x: sin(x) - 0.2, lambda _: True, (0, 1))
    reference = reference_root(model)
    converged = solve(model, "newton", (0, 1), (0.5, 0.7), 1e-10, 15, reference)
    assert converged["converged"]
    limited = solve(model, "bisection", (0, 1), (0.5, 0.7), 1e-10, 1, reference)
    assert limited["failure_type"] == "iteration_limit"


def test_van_der_waals_gas_branch():
    model, _ = model_for("van_der_waals", {"temperature": 250, "pressure": 2e6})
    gas_root = reference_root(model)
    liquid_root = brentq(model.f, 4.267e-5, 8e-5)
    assert gas_root > liquid_root
    result = solve(model, "bisection", (4.2671e-5, 8e-5), (0, 0), 1e-10, 100, gas_root)
    assert result["converged"]
    assert result["root"] == pytest.approx(liquid_root, abs=1e-9)
    assert any("reference root" in warning for warning in result["warnings"])
