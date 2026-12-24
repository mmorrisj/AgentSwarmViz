"""How each model did, step by step through a stretch of time."""

from datetime import datetime, timedelta
from enum import IntEnum

from pydantic import BaseModel
from sqlalchemy import Engine, Interval, and_, case, func, literal, or_, select

from .db import Event
from .summary import count, is_completed, is_error, is_request, named_model, percentile

OTHER = "Other models"  # No model can have this name, because names with a space are not stored.
NAMED = 6  # How many models can have a colour of their own and still be told apart.
REMEMBERED = timedelta(days=30)
MOST_STEPS = 1000


class StepHours(IntEnum):
    HOUR = 1
    DAY = 24


class TrendPoint(BaseModel):
    at: datetime
    model: str
    requests: int
    failed: int
    typical_ms: float | None
    cost_usd: float


class Trends(BaseModel):
    since: datetime
    until: datetime
    step_hours: int
    # In a fixed order, for colours: the first seen in the last 30 days comes first.
    models: list[str]
    # A step in which a model did nothing is left out.
    points: list[TrendPoint]


def trends(engine: Engine, since: datetime, until: datetime, step_hours: StepHours) -> Trends:
    """The same counts as the summary, for each step from `since`."""
    asked = or_(is_request(Event), is_error(Event))
    model = named_model(Event)
    recent = and_(Event.at >= min(since, until - REMEMBERED), Event.at < until, asked)
    seen = select(model.label("model"), func.count().label("requests"), func.min(Event.at).label("first"))
    seen = seen.where(recent).group_by(model)

    with engine.connect() as db:
        rows = db.execute(seen).all()
        most_used = sorted(rows, key=lambda row: (-row.requests, row.model))[:NAMED]
        named = [row.model for row in sorted(most_used, key=lambda row: (row.first, row.model))]

        step = literal(timedelta(hours=step_hours), Interval)
        events = (
            select(
                Event,
                func.date_bin(step, Event.at, since).label("step"),
                case((model.in_(named), model), else_=OTHER).label("shown"),
            )
            .where(Event.at >= since, Event.at < until, asked)
            .subquery()
        )
        points = (
            select(
                events.c.step.label("at"),
                events.c.shown.label("model"),
                func.count().label("requests"),
                count(is_error(events.c)).label("failed"),
                percentile(0.5, events.c.duration_ms, is_completed(events.c)).label("typical_ms"),
                (func.coalesce(func.sum(events.c.cost_micros), 0) / 1_000_000).label("cost_usd"),
            )
            .group_by(events.c.step, events.c.shown)
            .order_by(events.c.step, events.c.shown)
        )
        found = [TrendPoint(**row) for row in db.execute(points).mappings()]
    models = named + ([OTHER] if len(rows) > NAMED else [])
    return Trends(since=since, until=until, step_hours=step_hours, models=models, points=found)
