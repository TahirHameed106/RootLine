# RootLine

<img src="frontend/src/rootline-logo.svg" alt="RootLine logo" width="64" height="64">

RootLine is an interactive numerical methods lab for finding roots of engineering equations. Run several solvers on the same problem, compare their accuracy and iteration counts, and replay the individual steps. Use the experiment screens to see how convergence changes with the starting guess or with the equation’s inputs.

[Open the live RootLine app](https://frontend-snowy-eight-25.vercel.app/)

Choose **Sign in** and use the username `rootline` with the demo password provided by the team.

![RootLine Solve screen with a Colebrook–White run, six solver results, and a convergence chart](docs/screenshots/solve.png)

## Project scope

RootLine compares numerical solvers on the same engineering problem using a consistent iteration limit, tolerance, and reference root. Each run exposes why one method converged faster, stalled, or moved to another branch. The experiment screens vary one condition at a time so its effect is easier to see.

## Supported equations

| Equation | Quantity solved |
| --- | --- |
| Colebrook–White | Darcy friction factor for pipe flow |
| Kepler | Eccentric anomaly for an elliptical orbit |
| van der Waals | Molar volume, with the gas-phase root used as the reference |
| Manning | Flow depth in a rectangular open channel |

## How to use RootLine

| Screen | What you can do |
| --- | --- |
| **Solve** | Choose an equation, enter its parameters, select solvers, and click **Compare methods**. Use **Convergence** for the error plot, **Path to root** to replay steps, and **Iterations** for the numerical trace. Open **Advanced solver settings** to change the bracket, initial guesses, tolerance, or iteration limit. |
| **Failure Lab** | Replay four Newton–Raphson failure cases: oscillation, jumping to another root, overshooting near an inflection point, and taking a large step near a flat slope. Enable **Replay with bracketed fix** to compare the hybrid solver on the same case. |
| **Sensitivity** | Run Newton–Raphson, Secant, or Fixed-Point Iteration over a range of initial guesses while holding the equation parameters fixed. Select a trial to replay its steps. |
| **Sweep** | Vary an equation parameter and plot the resulting reference root. For Colebrook–White, add a second roughness value to compare curves. Download the plot as PNG or the primary sweep as CSV. |
| **History** | Find recent Solve runs, reopen their original settings and results, download iteration CSVs, or compare two saved runs. Deleting a run offers a brief undo window. |
| **Learn** | Read the update formula for each solver and replay a worked example. |

### Screen previews

<details>
<summary>Mobile Solve preview</summary>

![RootLine at a 390-pixel mobile viewport showing the solver controls and convergence chart](docs/screenshots/mobile-solve.png)

</details>

<details>
<summary>Solver replay</summary>

![Path to root view with a bisection step and replay controls](docs/screenshots/solver-replay.png)

</details>

<details>
<summary>Failure Lab</summary>

![Newton–Raphson oscillation demonstration with replay controls](docs/screenshots/failure-lab.png)

</details>

<details>
<summary>Sensitivity</summary>

![Starting-guess sensitivity with a trial outcome strip and iteration plot](docs/screenshots/sensitivity.png)

</details>

<details>
<summary>Sweep</summary>

![Reynolds number sweep showing the change in Darcy friction factor](docs/screenshots/sweep.png)

</details>

<details>
<summary>History</summary>

![History screen showing filters and a saved comparison](docs/screenshots/history.png)

</details>

<details>
<summary>Learn</summary>

![Learn screen with the bisection formula and a worked example](docs/screenshots/learn.png)

</details>

### Default problems

| Equation | Starting parameters |
| --- | --- |
| Colebrook–White | Pipe diameter 0.1 m, absolute roughness 0.000045 m, Reynolds number 100,000 |
| Kepler | Mean anomaly 1 rad, eccentricity 0.5 |
| van der Waals | Pressure 5 MPa, temperature 300 K, attraction constant 0.364 Pa·m⁶/mol², excluded volume 4.267 × 10⁻⁵ m³/mol |
| Manning | Discharge 10 m³/s, bottom width 5 m, roughness 0.013, bed slope 0.001 |

### Numerical methods

| Method | Starting inputs | How it updates the estimate |
| --- | --- | --- |
| Bisection | Bracket | Halves the interval and keeps the half containing a sign change. |
| Regula Falsi | Bracket | Uses the intersection of the endpoint secant line with the horizontal axis. |
| Fixed-Point Iteration | One guess | Repeatedly evaluates a rearranged form of the equation. |
| Newton–Raphson | One guess | Uses the function value and its derivative to take a tangent step. |
| Secant | Two guesses | Estimates the slope from the last two points. |
| Bisection–Newton | Bracket | Narrows the bracket and uses Newton steps when they stay inside it. |

A bracket should contain an endpoint root or have opposite signs at its endpoints. The **residual** measures how closely an estimate satisfies the equation. **True error** measures its distance from the reference root. RootLine shows relative error as a percentage when the reference root is nonzero and absolute error when it is zero. The tolerance columns show the first iteration that met each threshold. A dash means the threshold was not reached within the iteration limit. A solver stops when it finds a zero residual or when both the residual and the scaled step satisfy the chosen tolerance.

## Run locally on Windows

Install Python and Node.js with npm. Open two PowerShell terminals from the project folder.

**Terminal 1 — Backend**

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload
```

**Terminal 2 — Frontend**

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run dev
```

Open [RootLine](http://localhost:5173) to use the app or [FastAPI’s interactive API docs](http://127.0.0.1:8000/docs) to inspect the endpoints. Vite forwards requests under `/api` to the backend on port 8000. SQLite creates `backend/lab.sqlite3` when the backend starts.

**First run.** Open **Solve**, select **Colebrook–White**, and keep the default inputs. Click **Compare methods**, open **Path to root**, and step through Bisection and Newton–Raphson. Then open **History** to find the saved run.

## Architecture and API

The production deployment serves React and FastAPI through Vercel on one domain. Saved runs are stored in Neon Postgres. Local development uses SQLite by default.

```mermaid
flowchart LR
    Browser["React interface"] -->|"JSON requests and CSV downloads"| API["FastAPI"]
    API --> Solvers["Equation models and root-finding solvers"]
    API --> Storage["SQLAlchemy"]
    Storage --> Database[("SQLite")]
```

| Path | Responsibility |
| --- | --- |
| `frontend/src/` | Screens, solver settings, Chart.js plots, iteration tables, and replay. |
| `backend/app/equations.py` | Engineering equation definitions, input domains, and defaults. |
| `backend/app/solvers.py` | Numerical methods, stopping rules, and iteration logs. |
| `backend/app/main.py` | FastAPI routes and experiment workflows. |
| `backend/app/storage.py` | SQLite models, saved runs, and result persistence. |
| `backend/app/access.py` | Optional shared sign-in for private deployments. |
| `backend/tests/` | Solver and API regression tests. |

The React frontend handles forms, charts, and replay. FastAPI validates input, runs the numerical methods, and uses SQLAlchemy to store saved comparisons and their iteration traces in SQLite. The Learn examples and experiments work without creating Solve history entries.

| Path | Purpose |
| --- | --- |
| `GET /api/equations` | List equations, parameters, defaults, and supported methods. |
| `POST /api/runs` | Run a solver comparison and save it. |
| `POST /api/preview` | Run a comparison for an example without saving it. |
| `GET /api/runs` | List recent saved comparisons. |
| `GET /api/runs/{id}` · `DELETE /api/runs/{id}` | Retrieve or delete a saved run. |
| `GET /api/runs/{id}/csv` | Download a run’s iteration records. |
| `GET /api/demonstrations` | Load the failure examples and their bracketed solutions. |
| `POST /api/sensitivity` · `POST /api/sweep` | Run a starting-guess experiment or parameter sweep. |

### Example API request

With the backend running locally, this PowerShell example compares Bisection and Newton–Raphson on the default Colebrook–White problem.

```powershell
$body = @{
    equation = 'colebrook'
    methods = @('bisection', 'newton')
    tolerance = 1e-6
    max_iterations = 100
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8000/api/preview' -ContentType 'application/json' -Body $body
```

The response includes the reference root, solver outcomes, and individual iteration records.

## Deploy privately

Build the React frontend and serve it over HTTPS on the same origin as FastAPI. Route `/api` to FastAPI and serve the React entry page for app routes such as `/history` and `/learn`. Configure the backend as follows.

| Setting | Purpose |
| --- | --- |
| `ROOTLINE_ACCESS_PASSWORD` | Set as a host secret to enable shared sign-in. |
| `ROOTLINE_ACCESS_USERNAME` | Optional username override. The default is `rootline`. |
| `LAB_DB_PATH` | Path to the SQLite file. Use a writable location on persistent storage to keep history across restarts and redeploys. |

Forward the browser’s `Authorization` header to FastAPI. The shared login grants invited users access to the solver, saved runs, exports, and deletion. Leave both access variables unset for local development without sign-in.

After deploying, sign in, run a comparison, and reload **History** to verify the run was saved. Redeployments connected to the same persistent database retain History.

### Vercel Hobby demo

Import the repository root as a Vercel Services project. The root `vercel.json` deploys Vite and FastAPI together and routes `/api` to the backend. Set `ROOTLINE_ACCESS_PASSWORD` as a server-side secret to require sign-in.

For persistent History, connect a PostgreSQL database such as Neon to the Vercel project. Set `DATABASE_URL` to its pooled connection URL in the Production environment and redeploy. FastAPI creates the tables on startup. Local development defaults to SQLite. Setting `LAB_DB_PATH=/tmp/rootline.sqlite3` without `DATABASE_URL` provides temporary demo storage. Existing SQLite runs stay in their original database when you connect Postgres.

## Tests and production build

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest backend
npm.cmd --prefix frontend run build
```

The production build writes assets to `frontend/dist`.

All six screens were checked at viewport widths of 320, 360, 390, and 768 pixels with touch input. Wide result tables scroll inside their own panels.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| The page opens but equations fail to load | Confirm FastAPI is running on port 8000. Open `http://127.0.0.1:8000/api/equations` to check the backend directly. |
| The app keeps asking you to sign in | Check the deployed username and password, and confirm that your proxy forwards `Authorization`. |
| A solver does not converge | Open its iteration log and check the bracket or starting guesses. Use **Sensitivity** to see how another guess affects the result. |
| Saved runs disappear after deployment | Check that Production has `DATABASE_URL` set and that the new deployment connects to the same Postgres database. For SQLite hosting, check that `LAB_DB_PATH` points to a writable persistent disk. |

## Documentation

[Project report (Word)](docs/RootLine-Project-Report.docx)

[User guide](docs/USER-GUIDE.md) · [Architecture and API](docs/ARCHITECTURE.md) · [PRD](docs/PRD.md) · [SRS](docs/SRS.md)

## Team

Abdul Wahab · Tahir Hameed · Umair Latif
