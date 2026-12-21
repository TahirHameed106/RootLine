# Architecture

## Components

| Component | Responsibility |
| --- | --- |
| `backend/app/equations.py` | Equation metadata, physical domains, residuals, derivatives, fixed-point maps, and reference brackets. |
| `backend/app/solvers.py` | Iterative methods, stopping rules, traces, true errors, and convergence metrics. |
| `backend/app/main.py` | FastAPI routes, request validation, comparisons, and experiments. |
| `backend/app/storage.py` | SQLAlchemy models, SQLite initialization, and transactional history. |
| `frontend/src` | React controls, Chart.js plots, tables, history, and experiment views. |

The browser sends a comparison request to FastAPI. The backend validates equation inputs, computes the reference root, runs the selected methods, and writes the request and results in one SQLite transaction. History and CSV export read that stored snapshot. The Vite dev server proxies `/api` to FastAPI.

## API

| Method and path | Result |
| --- | --- |
| `GET /api/equations` | Equation parameters, formulas, and solver defaults. |
| `POST /api/runs` | Execute and persist a comparison. |
| `GET /api/runs` | List recent comparisons. |
| `GET /api/runs/{id}` | Retrieve a saved run and its results. |
| `GET /api/runs/{id}/csv` | Download iteration logs. |
| `GET /api/demonstrations` | Return Newton failure examples and explanations. |
| `POST /api/sensitivity` | Evaluate a method over starting values. |
| `POST /api/sweep` | Evaluate roots over parameter values. |
