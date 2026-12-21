import csv
from io import StringIO

from fastapi.testclient import TestClient
import pytest

from backend.app.main import create_app


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path / "lab.sqlite3")) as session:
        yield session


def test_comparison_history_and_csv(client):
    catalog = client.get("/api/equations").json()
    assert len(catalog["equations"]) == 4
    assert len(catalog["methods"]) == 6
    response = client.post("/api/runs", json={"equation": "colebrook", "tolerance": 0.001})
    assert response.status_code == 201
    run = response.json()
    assert all(result["converged"] for result in run["results"])
    bisection = run["results"][0]
    assert bisection["thresholds"]["1e-09"] > bisection["iterations"]
    href = f'/api/runs/{run["id"]}'
    assert client.get("/api/runs").json()[0]["id"] == run["id"]
    assert client.get(href).json() == run
    downloaded = client.get(href + "/csv")
    assert downloaded.headers["content-type"].startswith("text/csv")
    rows = list(csv.DictReader(StringIO(downloaded.text)))
    assert {row["method"] for row in rows} == set(catalog["methods"])
    assert client.get("/api/runs/999").status_code == 404


def test_experiments_and_validation(client):
    invalid = client.post("/api/runs", json={"equation": "kepler", "parameters": {"eccentricity": 1}})
    assert invalid.status_code == 422
    assert client.post("/api/runs", json={"equation": "kepler", "methods": ["newton", "newton"]}).status_code == 422
    sweep = client.post("/api/sweep", json={
        "equation": "colebrook", "parameter": "reynolds", "start": 1e4, "end": 1e6, "samples": 3,
    }).json()
    assert sweep["logarithmic"]
    assert sweep["points"][1]["value"] == pytest.approx(1e5)
    assert sweep["points"][0]["root"] > sweep["points"][-1]["root"]
    trials = client.post("/api/sensitivity", json={
        "equation": "kepler", "start": -1, "end": 1, "samples": 3,
    }).json()["trials"]
    assert len(trials) == 3 and all(trial["converged"] for trial in trials)
    demos = client.get("/api/demonstrations").json()
    assert len(demos) == 4
    assert demos[0]["result"]["failure_type"] == "iteration_limit"
    assert demos[1]["result"]["warnings"]
    assert demos[-1]["result"]["rows"][0]["x_next"] == pytest.approx(51.65)
    assert all(case["fixed_result"]["converged"] for case in demos)


def test_private_deployment_requires_credentials(monkeypatch, tmp_path):
    monkeypatch.setenv("ROOTLINE_ACCESS_PASSWORD", "sample-test-password")
    monkeypatch.delenv("ROOTLINE_ACCESS_USERNAME", raising=False)
    with TestClient(create_app(tmp_path / "private.sqlite3")) as client:
        credentials = ("rootline", "sample-test-password")
        assert client.get("/docs").status_code == 401
        assert client.get("/api/equations", auth=("rootline", "wrong")).status_code == 401
        assert client.get("/api/equations", headers={"Authorization": "Basic invalid!"}).status_code == 401
        assert client.get("/api/sign-in", follow_redirects=False).headers["WWW-Authenticate"].startswith("Basic ")
        signed_in = client.get("/api/sign-in?next=/?run=1", auth=credentials, follow_redirects=False)
        assert signed_in.headers["Location"] == "/?run=1"
        unsafe_redirect = client.get("/api/sign-in?next=//example.com", auth=credentials, follow_redirects=False)
        assert unsafe_redirect.headers["Location"] == "/"

        created = client.post("/api/runs", json={"equation": "kepler"}, auth=credentials)
        assert created.status_code == 201
        path = f'/api/runs/{created.json()["id"]}'
        assert client.get("/api/runs").status_code == 401
        assert client.get(path + "/csv").status_code == 401
        assert client.delete(path).status_code == 401
        assert client.delete(path, auth=credentials, headers={"Sec-Fetch-Site": "cross-site"}).status_code == 403
        csv = client.get(path + "/csv", auth=credentials)
        assert csv.status_code == 200 and csv.headers["Cache-Control"] == "no-store"
        assert client.delete(path, auth=credentials).status_code == 204


def test_empty_access_password_fails_closed(monkeypatch, tmp_path):
    monkeypatch.setenv("ROOTLINE_ACCESS_PASSWORD", "")
    with pytest.raises(RuntimeError, match="nonempty password"):
        create_app(tmp_path / "private.sqlite3")
