# Product Requirements Document

## Comparing Numerical Methods for a Real Engineering Equation

This Numerical Analysis Lab project gives students a way to run root-finding methods side by side, explain differences in convergence, and reproduce failures caused by unsuitable starting values.

## Users and workflow

1. Select an engineering equation and review its parameters, units, and defaults.
2. Choose one or more solvers and supply the bracket, starting guesses, tolerance, and iteration limit relevant to the selected methods.
3. Compare estimated roots, residuals, iteration counts, true percent relative errors, and convergence plots.
4. Inspect individual iterations or run a demonstration, starting-guess sensitivity test, or parameter sweep.
5. Reopen a saved comparison or export its iteration data for a lab report.

## Scope and acceptance

| Capability | Acceptance criterion |
| --- | --- |
| Engineering equations | Colebrook–White, Kepler, van der Waals, and Manning are available with usable defaults and physical-domain validation. |
| Solvers | Bisection, Regula Falsi, Fixed-Point Iteration, Newton–Raphson, Secant, and a bisection–Newton hybrid are implemented using Python arithmetic. |
| Comparison | A run shows outcome, residual, iteration count, convergence order where estimable, iteration details, a shared log-scale error chart, and counts at tolerances 10⁻³, 10⁻⁶, and 10⁻⁹. |
| Stability | Students can reproduce Newton oscillation, root jumping, divergence near an inflection point, and failure near a zero derivative, with explanations. |
| Experiments | Students can test sensitivity to starting values and sweep a physical parameter. Colebrook sweeps support Reynolds number versus friction factor. |
| Reproducibility | SQLite persists comparison inputs and results. A saved run can be reopened and downloaded as CSV. |
| Verification | Automated tests check the numerical results against known or independently computed reference values and cover failure cases. |

## Delivery order

1. Establish the equation catalog, solver contracts, reference-root handling, REST API, and numerical tests.
2. Connect the React comparison interface, convergence plots, persistent history, and CSV export.
3. Add stability demonstrations, sensitivity and sweep interfaces, and validate the lab workflows end to end.

The proposal is the scope reference. Authentication, multi-user administration, and cloud hosting are outside this lab release.
