import os
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import delete, ForeignKey, JSON, String, URL, create_engine, event, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship

from .equations import CATALOG
from .solvers import METHODS


class Base(DeclarativeBase):
    pass


class Equation(Base):
    __tablename__ = "equation"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    definition: Mapped[dict] = mapped_column(JSON)


class Method(Base):
    __tablename__ = "method"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str]


class Run(Base):
    __tablename__ = "run"
    id: Mapped[int] = mapped_column(primary_key=True)
    equation: Mapped[str] = mapped_column(ForeignKey("equation.id"))
    created_at: Mapped[str]
    reference: Mapped[float]
    settings: Mapped[dict] = mapped_column(JSON)
    results: Mapped[list["RunResult"]] = relationship(order_by="RunResult.id")


class RunResult(Base):
    __tablename__ = "run_result"
    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("run.id"))
    method: Mapped[str] = mapped_column(ForeignKey("method.id"))
    summary: Mapped[dict] = mapped_column(JSON)
    rows: Mapped[list["IterationLog"]] = relationship(order_by="IterationLog.id")


class IterationLog(Base):
    __tablename__ = "iteration_log"
    id: Mapped[int] = mapped_column(primary_key=True)
    result_id: Mapped[int] = mapped_column(ForeignKey("run_result.id"))
    values: Mapped[dict] = mapped_column(JSON)


def create_database(path=None):
    database = path or os.environ.get("LAB_DB_PATH") or Path(__file__).resolve().parents[1] / "lab.sqlite3"
    engine = create_engine(URL.create("sqlite", database=str(database)))

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys = ON")

    Base.metadata.create_all(engine)
    with Session(engine) as session, session.begin():
        for key, definition in CATALOG.items():
            session.merge(Equation(id=key, definition=definition))
        for key, name in METHODS.items():
            session.merge(Method(id=key, name=name))
    return engine


def serialize(run, include_results=False):
    data = dict(id=run.id, equation=run.equation, created_at=run.created_at,
                reference=run.reference, settings=run.settings)
    if include_results:
        data["results"] = [
            dict(result.summary, method=result.method, rows=[row.values for row in result.rows])
            for result in run.results
        ]
    return data


def save_run(engine, equation, reference, settings, results):
    with Session(engine) as session, session.begin():
        run = Run(equation=equation, reference=reference, settings=settings,
                  created_at=datetime.now(timezone.utc).isoformat())
        for result in results:
            summary = {k: v for k, v in result.items() if k not in ("rows", "method")}
            run.results.append(RunResult(
                method=result["method"], summary=summary,
                rows=[IterationLog(values=row) for row in result["rows"]],
            ))
        session.add(run)
        session.flush()
        return serialize(run, include_results=True)


def list_runs(engine):
    with Session(engine) as session:
        query = select(Run).order_by(Run.id.desc()).limit(50)
        return [serialize(run) for run in session.scalars(query)]


def get_run(engine, run_id):
    with Session(engine) as session:
        run = session.get(Run, run_id)
        return serialize(run, include_results=True) if run else None


def delete_run(engine, run_id):
    with Session(engine) as session, session.begin():
        result_ids = select(RunResult.id).where(RunResult.run_id == run_id)
        session.execute(delete(IterationLog).where(IterationLog.result_id.in_(result_ids)))
        session.execute(delete(RunResult).where(RunResult.run_id == run_id))
        return session.execute(delete(Run).where(Run.id == run_id)).rowcount > 0
