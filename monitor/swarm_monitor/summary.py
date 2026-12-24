"""What the stored events add up to over a stretch of time."""

from datetime import datetime

from pydantic import BaseModel
from sqlalchemy import Engine, and_, case, distinct, func, or_, select

from .db import Event


# What each kind of event means. `c` is the events table, or a query with the same columns.
def is_request(c):
    return c.name == "api_request"


def is_error(c):
    return c.name == "api_error"


def is_completed(c):
    return and_(is_request(c), c.request_status.is_(None))


def named_model(c):
    return func.coalesce(c.model, "unknown")


def count(condition):
    return func.count(case((condition, 1)))


def percentile(share, column, condition):
    return func.percentile_cont(share).within_group(column).filter(condition)


class ModelSummary(BaseModel):
    model: str
    requests: int
    # Requests Claude Code gave up on, after its own retries.
    failed: int
    # Answers that broke off part way. Claude Code then tries again, which is another request.
    broken: int
    # Requests Claude Code stopped before the answer ended.
    cancelled: int
    refused: int
    # The median and the 95th percentile, over completed requests.
    typical_ms: float | None
    slow_ms: float | None
    typical_first_ms: float | None
    input_tokens: int
    output_tokens: int
    # How much of the text sent was read from the cache, from 0 to 1.
    cache_share: float | None
    # Claude Code's own estimate.
    cost_usd: float


class ErrorSummary(BaseModel):
    model: str
    # The HTTP status, or nothing when there was no answer at all.
    status: int | None
    count: int


class ToolSummary(BaseModel):
    tool: str
    calls: int
    failed: int
    denied: int
    typical_ms: float | None
    slow_ms: float | None


class Summary(BaseModel):
    since: datetime
    until: datetime
    sessions: int
    models: list[ModelSummary]
    errors: list[ErrorSummary]
    tools: list[ToolSummary]


def summarise(engine: Engine, since: datetime, until: datetime) -> Summary:
    """The events from `since` up to, but not including, `until`."""
    period = and_(Event.at >= since, Event.at < until)
    request, error, completed = is_request(Event), is_error(Event), is_completed(Event)
    result, denied = Event.name == "tool_result", and_(Event.name == "tool_decision", Event.decision == "reject")
    model, tool = named_model(Event), func.coalesce(Event.tool, "unknown")

    def total(column):
        return func.coalesce(func.sum(column).filter(request), 0)

    sent = total(Event.input_tokens) + total(Event.cache_read_tokens) + total(Event.cache_creation_tokens)
    models = (
        select(
            model.label("model"),
            count(or_(request, error)).label("requests"),
            count(error).label("failed"),
            count(and_(request, Event.request_status == "failed")).label("broken"),
            count(and_(request, Event.request_status == "cancelled")).label("cancelled"),
            # When another model then answered, the person never saw the refusal.
            count(and_(Event.name == "api_refusal", Event.fallback_hop.is_not(True))).label("refused"),
            percentile(0.5, Event.duration_ms, completed).label("typical_ms"),
            percentile(0.95, Event.duration_ms, completed).label("slow_ms"),
            percentile(0.5, Event.ttft_ms, completed).label("typical_first_ms"),
            total(Event.input_tokens).label("input_tokens"),
            total(Event.output_tokens).label("output_tokens"),
            (total(Event.cache_read_tokens) / func.nullif(sent, 0)).label("cache_share"),
            (total(Event.cost_micros) / 1_000_000).label("cost_usd"),
        )
        .where(period, Event.name.in_(("api_request", "api_error", "api_refusal")))
        .group_by(model)
        .order_by(count(or_(request, error)).desc(), model)
    )
    errors = (
        select(model.label("model"), Event.status_code.label("status"), func.count().label("count"))
        .where(period, error)
        .group_by(model, Event.status_code)
        .order_by(model, Event.status_code.nulls_last())
    )
    tools = (
        select(
            tool.label("tool"),
            func.count().label("calls"),
            count(and_(result, Event.success.is_(False))).label("failed"),
            count(denied).label("denied"),
            percentile(0.5, Event.duration_ms, result).label("typical_ms"),
            percentile(0.95, Event.duration_ms, result).label("slow_ms"),
        )
        # A call that was allowed also has its result, so only refusals count here from the decisions.
        .where(period, or_(result, denied))
        .group_by(tool)
        .order_by(func.count().desc(), tool)
    )
    with engine.connect() as db:
        return Summary(
            since=since,
            until=until,
            sessions=db.scalar(select(func.count(distinct(Event.session_id))).where(period)),
            models=[dict(row) for row in db.execute(models).mappings()],
            errors=[dict(row) for row in db.execute(errors).mappings()],
            tools=[dict(row) for row in db.execute(tools).mappings()],
        )
