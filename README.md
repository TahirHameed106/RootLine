# RootLine

RootLine is an interactive numerical methods lab for finding roots of four engineering equations: Colebrook–White, Kepler, van der Waals, and Manning. Compare how quickly solvers converge, replay their iterations, and see how starting guesses and equation parameters affect the results.

## Features

- Compare six root-finding methods using convergence plots, iteration tables, and a reference root.
- Explore common Newton–Raphson failures, test sensitivity to starting guesses, and sweep equation parameters.
- Save and compare runs, export tables as CSV, and download plots as PNG.

**Built with** React, Vite, Chart.js, FastAPI, and SQLite.

## Run locally on Windows

Install Python and Node.js with npm. Open two PowerShell terminals in the project folder.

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

[Open RootLine](http://localhost:5173) · [API docs](http://127.0.0.1:8000/docs)

## Private deployment

Serve the built frontend and FastAPI under the same HTTPS origin. Set `ROOTLINE_ACCESS_PASSWORD` as a backend secret to enable shared sign-in. The default username is `rootline`. Set `ROOTLINE_ACCESS_USERNAME` to change it. Set `LAB_DB_PATH` to a SQLite file on persistent storage to keep saved runs across deployments.

## Tests and build

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest backend
npm.cmd --prefix frontend run build
```

## Documentation

[User guide](docs/USER-GUIDE.md) · [Architecture and API](docs/ARCHITECTURE.md) · [PRD](docs/PRD.md) · [SRS](docs/SRS.md)

## Team

Abdul Wahab · Tahir Hameed · Umair Latif
