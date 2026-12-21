# User Guide

## Compare solvers

Select one of the four engineering equations. Start with the defaults, choose the methods to compare, and select **Run comparison**. The chart uses a logarithmic error axis. Open a method's iteration log to see the current and next estimates, the residual at the current estimate, and the true error for the next estimate.

Bisection, Regula Falsi, and the hybrid use the bracket. Fixed-Point Iteration and Newton–Raphson use the first guess. Secant uses both guesses. The tolerance columns show the first iteration at which each threshold was met. A dash means the method did not reach that threshold within the configured iteration limit or that an estimate could not be calculated.

The residual measures how closely an estimate satisfies the equation. True error measures distance from the selected reference root. For van der Waals, a solver can satisfy the equation on a different branch. The iteration log gives a warning when the result differs materially from the gas-phase reference root.

## Explore stability

Open **Experiments** for starting-guess sensitivity, parameter sweeps, and Newton drawback examples. For a Colebrook sweep, choose Reynolds number and enter endpoints such as 4,000 and 1,000,000 to plot the friction factor on a logarithmic Reynolds axis.

## Reopen and export a comparison

Open **History** to reopen a saved comparison or download its CSV. The CSV includes one row per iteration so the comparison can be reproduced in a spreadsheet or used in a lab report.
