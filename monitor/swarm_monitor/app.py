"""The service: Claude Code sends its telemetry to /v1/logs, and the page at / charts what it adds up to."""

import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Annotated

import uvicorn
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import AwareDatetime
from sqlalchemy import Engine, text
from sqlalchemy.exc import OperationalError

from .db import make_engine, migrate, store
from .events import events_in
from .summary import Summary, summarise
from .trends import MOST_STEPS, StepHours, Trends, trends

HOST, PORT = "127.0.0.1", 4318  # 4318 is the usual port for this kind of telemetry.
LARGEST_BATCH = 16 * 1024 * 1024


PAGE = Path(__file__).parent / "page"

Period = tuple[datetime, datetime]


def period(since: AwareDatetime | None = None, until: AwareDatetime | None = None) -> Period:
    until = until or datetime.now(UTC)
    since = since or until - timedelta(days=1)
    if since >= until:
        raise HTTPException(422, "`since` must be earlier than `until`.")
    return since, until


def create_app(engine: Engine | None = None) -> FastAPI:
    engine = engine or make_engine()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        await run_in_threadpool(migrate, engine)
        yield

    app = FastAPI(title="Swarm monitor", lifespan=lifespan)
    # There is no sign-in, so only this machine may ask. This stops a web page that points its own
    # name at 127.0.0.1 from reading the answers.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])

    @app.exception_handler(OperationalError)
    async def database_down(request: Request, error: OperationalError) -> JSONResponse:
        # Claude Code sends a batch again after a 503, but not after a 500.
        return JSONResponse({"detail": "The database is not answering."}, 503)

    @app.post("/v1/logs")
    async def receive_logs(request: Request) -> dict:
        if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/json":
            raise HTTPException(415, "Send JSON: set OTEL_EXPORTER_OTLP_PROTOCOL=http/json.")
        content = bytearray()
        async for chunk in request.stream():
            content += chunk
            if len(content) > LARGEST_BATCH:
                raise HTTPException(413, "This batch is too large.")
        try:
            body = json.loads(content)
        except (ValueError, RecursionError):
            raise HTTPException(400, "This is not valid JSON.") from None
        if not isinstance(body, dict):
            raise HTTPException(400, "This is not a telemetry batch.")
        await run_in_threadpool(store, engine, events_in(body))
        return {}

    @app.get("/api/summary")
    def get_summary(period: Annotated[Period, Depends(period)]) -> Summary:
        """What happened from `since` until `until`: the last 24 hours, unless you say otherwise."""
        return summarise(engine, *period)

    @app.get("/api/trends")
    def get_trends(period: Annotated[Period, Depends(period)], step_hours: StepHours = 1) -> Trends:
        """How each model did in each step of that time. Steps are counted from `since`."""
        since, until = period
        if (until - since) / timedelta(hours=step_hours) > MOST_STEPS:
            raise HTTPException(422, f"That is more than {MOST_STEPS} steps. Ask for longer steps or less time.")
        return trends(engine, since, until, step_hours)

    @app.get("/health")
    def get_health() -> dict[str, str]:
        with engine.connect() as db:
            db.execute(text("SELECT 1"))
        return {"status": "ok"}

    # Last, because it answers for every address that nothing above does.
    app.mount("/", StaticFiles(directory=PAGE, html=True))
    return app


def main() -> None:
    uvicorn.run(create_app(), host=HOST, port=PORT)
