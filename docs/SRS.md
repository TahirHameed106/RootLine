# Software Requirements Specification

## 1. Purpose and environment

The application compares iterative solutions of scalar engineering equations under reproducible numerical conditions. It runs locally using a React/Vite frontend, a Python 3.11/FastAPI backend, and SQLite. Chart.js displays comparison plots. Solver code uses Python's standard math library. SciPy may be used as a test oracle.

## 2. Functional requirements

| ID | Requirement |
| --- | --- |
| FR-01 | List each equation's physical parameters, units, limits, defaults, and starting controls. Validate requests both in the interface and at the API. |
| FR-02 | Implement Bisection, Regula Falsi, Fixed-Point Iteration, Newton–Raphson, Secant, and a bisection–Newton hybrid. Newton uses a central difference when an analytic derivative is unavailable. |
| FR-03 | Recognize endpoint roots, invalid brackets, domain errors, near-zero denominators, non-finite iterates, and iteration-limit failures. Warn when the fixed-point slope indicates a local contraction condition may fail. |
| FR-04 | Log iteration number, current estimate, residual, next estimate, and true percent relative error. Report absolute error when the reference root is zero. |
| FR-05 | Compare roots, residuals, status, iterations, positive errors on a shared log chart, iteration counts at `1e-3`, `1e-6`, and `1e-9`, and estimated convergence order when enough usable errors exist. |
| FR-06 | Provide deterministic Newton drawback examples with starting values, outcomes, and written explanations and remedies. |
| FR-07 | Repeat a selected open method across a range of starting values and report convergence, iteration counts, and approximate roots. |
| FR-08 | Sweep a selected physical parameter across an input range and report the root or per-point failure. Use logarithmic Reynolds spacing for Colebrook–White. |
| FR-09 | Store comparison inputs, results, and iteration logs in SQLite. Support history lookup and CSV export. |
| FR-10 | Provide automated solver and API tests, including independent reference values. |

## 3. Equation models

| Equation | Unknown | Inputs and domain |
| --- | --- | --- |
| Colebrook–White | Darcy friction factor `f > 0` | Pipe diameter, absolute roughness, and turbulent-flow Reynolds number. |
| Kepler | Eccentric anomaly `E` in radians | Mean anomaly in radians and elliptic eccentricity `0 ≤ e < 1`. |
| van der Waals | Molar volume `V > b` | Absolute pressure, absolute temperature, and gas constants `a` and `b` in SI units. Use the largest physical root as the default gas-phase reference when multiple roots exist. |
| Manning | Flow depth `y > 0` | A rectangular channel with discharge, bottom width, roughness coefficient, and bed slope. |

## 4. Numerical conventions

- Controls include a bracket `[a, b]`, first and second starting values, positive tolerance, and maximum iterations. Methods use the controls they need.
- Each equation computes an independent reference using a physical bracket and high-precision bisection. Reference selection is independent of the solver's user-entered bracket. A low-residual solution of a different branch is flagged separately.
- The convergence test uses residual magnitude and either an exact zero residual or a sufficiently small scaled step or bracket width. Threshold counts apply the same rule separately to each requested tolerance. Solver iteration logs use the tolerance chosen by the user.
- True percent relative error is `100 × |(reference − estimate) / reference|`. For a zero reference the result uses absolute error and labels the unit accordingly. Zero errors remain visible in tables and are omitted from logarithmic plots.
- Estimate observed order from successive positive true errors where the calculation is numerically valid. Leave the estimate empty when there is insufficient evidence.

## 5. System and data requirements

- Requests and responses use JSON except for CSV download. FastAPI exposes interactive OpenAPI documentation.
- The same comparison inputs produce the same numerical results within floating-point precision. History includes UTC timestamps and retains the original settings.
- SQLite stores equation and method catalogs, run inputs, per-method results, and iteration logs. Sensitivity results are returned as trials. The comparison history is the persisted experiment record.
- The interface works with a keyboard and shows validation and per-method failures next to the relevant controls and results.

## 6. Verification

The test suite checks default roots, accepted endpoints, invalid brackets, zero-reference error reporting, alternative-root reporting, failure demonstrations, persisted run retrieval, CSV export, sensitivity, and parameter sweeps. Verify the web interface by loading defaults, running comparisons, and reopening a saved result.
