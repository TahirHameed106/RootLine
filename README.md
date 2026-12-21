# Numerical Methods Lab

A local lab application for comparing root-finding methods on four engineering equations. See the [PRD](docs/PRD.md), [SRS](docs/SRS.md), [architecture and API](docs/ARCHITECTURE.md), and [user guide](docs/USER-GUIDE.md).

## Run on Windows

Open two PowerShell terminals at the repository root. In the first terminal, install and start the backend.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload
```

In the second terminal, start the frontend.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open [the lab interface](http://localhost:5173) or [the API documentation](http://127.0.0.1:8000/docs). The backend creates `backend/lab.sqlite3` when it starts. Set `LAB_DB_PATH` to use a separate SQLite file.

## Private deployment access

Set `ROOTLINE_ACCESS_PASSWORD` to a strong shared password in the host's backend secrets before starting FastAPI. Set `ROOTLINE_ACCESS_USERNAME` to override the default username `rootline`. Use HTTPS and forward the browser's `Authorization` header through the same-origin `/api` proxy. Visitors can select **Sign in** to open their browser's login prompt.

The shared login gives invited users access to the solver, saved runs, CSV downloads, and history deletion. Changing the password and restarting the backend revokes the old credentials. Leave both variables unset for open local development.

## Verify

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest backend
npm.cmd --prefix frontend run build
```
