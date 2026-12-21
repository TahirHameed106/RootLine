from contextlib import asynccontextmanager
from csv import DictWriter
from io import StringIO
from math import cos, exp, log, pi, sin

from fastapi import FastAPI, HTTPException, Request, Response
from pydantic import BaseModel, Field, FiniteFloat

from . import storage
from .access import configure_access, sign_in
from .equations import CATALOG, Model, model_for
from .solvers import METHODS, reference_root, solve


class Experiment(BaseModel):
    equation: str
    parameters: dict[str, FiniteFloat] = Field(default_factory=dict)


class Settings(Experiment):
    bracket: tuple[FiniteFloat, FiniteFloat] | None = None
    starts: tuple[FiniteFloat, FiniteFloat] | None = None
    tolerance: FiniteFloat = Field(default=1e-6, ge=1e-14, le=0.1)
    max_iterations: int = Field(default=100, ge=1, le=1000)


class Comparison(Settings):
    methods: list[str] = Field(default_factory=lambda: list(METHODS), min_length=1, max_length=6)


class RangeExperiment(Experiment):
    start: FiniteFloat = Field(ge=-1e12, le=1e12)
    end: FiniteFloat = Field(ge=-1e12, le=1e12)
    samples: int = Field(default=25, ge=2, le=100)


class Sensitivity(Settings, RangeExperiment):
    method: str = "newton"


class Sweep(RangeExperiment):
    parameter: str


def prepare(request):
    try:
        model, parameters = model_for(request.equation, request.parameters)
        return model, parameters, reference_root(model)
    except (ValueError, ArithmeticError) as exc:
        raise HTTPException(422, str(exc)) from exc


def points(request, logarithmic=False):
    if request.start >= request.end or (logarithmic and request.start <= 0):
        raise HTTPException(422, "Enter an ascending range with positive values for a logarithmic sweep.")
    low, high = request.start, request.end
    if logarithmic:
        return [low, *(exp(log(low) + (log(high) - log(low)) * i / (request.samples - 1))
                       for i in range(1, request.samples - 1)), high]
    return [low, *(low + (high - low) * i / (request.samples - 1)
                   for i in range(1, request.samples - 1)), high]


def calculate_comparison(data: Comparison):
    selected = set(data.methods)
    if len(selected) != len(data.methods) or not selected <= METHODS.keys():
        raise HTTPException(422, "Select distinct supported methods.")
    model, parameters, reference = prepare(data)
    spec = CATALOG[data.equation]
    bracket, starts = data.bracket or spec["bracket"], data.starts or spec["starts"]
    results = []
    for method in data.methods:
        result = solve(model, method, bracket, starts, data.tolerance, data.max_iterations, reference)
        if data.tolerance > 1e-9:
            extended = solve(model, method, bracket, starts, 1e-9, data.max_iterations, reference)
            result["thresholds"] = extended["thresholds"]
        results.append(result)
    settings = data.model_dump(mode="json")
    settings.update(parameters=parameters, bracket=bracket, starts=starts)
    return dict(equation=data.equation, reference=reference, settings=settings, results=results)


def create_app(database=None):
    @asynccontextmanager
    async def lifespan(app):
        app.state.db = storage.create_database(database)
        try:
            yield
        finally:
            app.state.db.dispose()

    app = FastAPI(title="Numerical Methods Lab", lifespan=lifespan)
    configure_access(app)
    app.add_api_route("/api/sign-in", sign_in, include_in_schema=False)

    @app.get("/api/equations")
    def catalog():
        return dict(equations=CATALOG, methods=METHODS)

    @app.post("/api/runs", status_code=201)
    def compare(data: Comparison, request: Request):
        result = calculate_comparison(data)
        return storage.save_run(request.app.state.db, **result)

    @app.post("/api/preview")
    def preview(data: Comparison):
        return calculate_comparison(data)

    @app.get("/api/runs")
    def history(request: Request):
        return storage.list_runs(request.app.state.db)

    @app.get("/api/runs/{run_id}")
    def saved(run_id: int, request: Request):
        result = storage.get_run(request.app.state.db, run_id)
        if result is None:
            raise HTTPException(404, "Experiment not found.")
        return result

    @app.delete("/api/runs/{run_id}", status_code=204)
    def remove(run_id: int, request: Request):
        if not storage.delete_run(request.app.state.db, run_id):
            raise HTTPException(404, "Experiment not found.")
        return Response(status_code=204)

    @app.get("/api/runs/{run_id}/csv")
    def export(run_id: int, request: Request):
        run = saved(run_id, request)
        stream = StringIO()
        writer = DictWriter(stream, [
            "equation", "method", "converged", "failure_type", "root", "reference",
            "n", "a", "b", "x_n", "f_x_n", "x_next", "f_x_next", "true_error", "error_unit",
        ])
        writer.writeheader()
        for result in run["results"]:
            summary = {key: result[key] for key in ("method", "converged", "failure_type", "root", "error_unit")}
            for row in result["rows"] or [{}]:
                writer.writerow(dict(summary, equation=run["equation"], reference=run["reference"], **row))
        return Response(stream.getvalue(), media_type="text/csv",
                        headers={"Content-Disposition": f'attachment; filename="experiment-{run_id}.csv"'})

    @app.get("/api/demonstrations")
    def demonstrations():
        cases = [
            ("Oscillation", "Newton alternates between 0 and 1 for x³ − 2x + 2.",
             "Bracket the negative root and use the hybrid method.",
             lambda x: x**3 - 2*x + 2, lambda x: 3*x*x - 2, 0, (-2, -1)),
            ("Root jumping", "For sin(x), a start at 2.4π jumps from near 2π to the root at zero.",
             "Bracket the intended crossing around 2π.", sin, cos, 2.4*pi, (1.8*pi, 2.2*pi)),
            ("Inflection point", "For (x − 1)³ + 0.512, a shallow tangent sends an iterate far below the target.",
             "Keep Newton steps inside a bracket.", lambda x: (x-1)**3+0.512,
             lambda x: 3*(x-1)**2, 5, (-1, 0.8)),
            ("Near-zero derivative", "For x¹⁰ − 1, the shallow slope at 0.5 sends the first update above 51.",
             "Bracket the positive root before applying Newton.", lambda x: x**10-1,
             lambda x: 10*x**9, 0.5, (0.5, 1.5)),
        ]
        return [
            dict(name=name, description=description, remedy=remedy, start=start,
                 result=solve(model, "newton", bracket, (start, start), 1e-9, 64, reference_root(model)),
                 fixed_result=solve(model, "hybrid", bracket, (start, start), 1e-9, 100, reference_root(model)))
            for name, description, remedy, f, derivative, start, bracket in cases
            for model in [Model(f, lambda _: True, bracket, derivative)]
        ]

    @app.post("/api/sensitivity")
    def sensitivity(data: Sensitivity):
        if data.method not in ("newton", "secant", "fixed_point"):
            raise HTTPException(422, "Select Newton–Raphson, Secant, or Fixed-Point Iteration.")
        model, _, reference = prepare(data)
        spec = CATALOG[data.equation]
        second = (data.starts or spec["starts"])[1]
        trials = []
        for start in points(data):
            result = solve(model, data.method, spec["bracket"], (start, second),
                           data.tolerance, data.max_iterations, reference)
            trials.append(dict(start=start, rows=result["rows"], error_unit=result["error_unit"], **{
                key: result[key] for key in ("converged", "iterations", "root", "failure_type", "warnings")
            }))
        return dict(reference=reference, trials=trials)

    @app.post("/api/sweep")
    def sweep(data: Sweep):
        _, parameters, _ = prepare(data)
        if data.parameter not in parameters:
            raise HTTPException(422, "Select a parameter belonging to the equation.")
        logarithmic = data.equation == "colebrook" and data.parameter == "reynolds"
        results = []
        for point in points(data, logarithmic):
            try:
                model, _ = model_for(data.equation, dict(parameters, **{data.parameter: point}))
                results.append(dict(value=point, root=reference_root(model), error=None))
            except (ValueError, ArithmeticError) as exc:
                results.append(dict(value=point, root=None, error=str(exc)))
        return dict(logarithmic=logarithmic, points=results)

    return app


app = create_app()
