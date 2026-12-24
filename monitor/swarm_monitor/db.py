"""The database: one table, with one row for each event kept."""

import os
from datetime import datetime
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import BigInteger, DateTime, Engine, Identity, Index, String, UniqueConstraint, create_engine
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

DEFAULT_URL = "postgresql+psycopg://monitor:monitor@127.0.0.1:5432/monitor"


class Base(DeclarativeBase):
    pass


class Event(Base):
    """One telemetry event. No column can hold free text: see events.py for what is kept."""

    __tablename__ = "events"
    __table_args__ = (
        # An exporter that gets no answer sends its batch again. The sequence starts again with each
        # process, so the time is part of what makes an event the same one.
        UniqueConstraint("session_id", "sequence", "name", "at", name="uq_events_sent_once"),
        Index("ix_events_at", "at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    name: Mapped[str] = mapped_column(String(32))
    session_id: Mapped[str] = mapped_column(String(100))
    sequence: Mapped[int] = mapped_column(BigInteger)
    agent_id: Mapped[str | None] = mapped_column(String(100))
    # Requests to the model.
    model: Mapped[str | None] = mapped_column(String(100))
    ttft_ms: Mapped[int | None] = mapped_column(BigInteger)
    input_tokens: Mapped[int | None] = mapped_column(BigInteger)
    output_tokens: Mapped[int | None] = mapped_column(BigInteger)
    cache_read_tokens: Mapped[int | None] = mapped_column(BigInteger)
    cache_creation_tokens: Mapped[int | None] = mapped_column(BigInteger)
    cost_micros: Mapped[int | None] = mapped_column(BigInteger)
    request_status: Mapped[str | None] = mapped_column(String(100))
    status_code: Mapped[int | None] = mapped_column(BigInteger)
    attempt: Mapped[int | None] = mapped_column(BigInteger)
    fallback_hop: Mapped[bool | None]
    # Tools.
    tool: Mapped[str | None] = mapped_column(String(100))
    success: Mapped[bool | None]
    error_type: Mapped[str | None] = mapped_column(String(100))
    decision: Mapped[str | None] = mapped_column(String(100))
    # Both.
    duration_ms: Mapped[int | None] = mapped_column(BigInteger)


def make_engine(url: str | None = None) -> Engine:
    return create_engine(url or os.environ.get("MONITOR_DATABASE_URL") or DEFAULT_URL, pool_pre_ping=True)


def migrate(engine: Engine) -> None:
    """Brings the database's tables up to date."""
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).parent / "migrations"))
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        command.upgrade(config, "head")


def store(engine: Engine, events: list[dict]) -> None:
    """Adds these events. One already stored is left as it is."""
    if events:
        with engine.begin() as connection:
            connection.execute(insert(Event).on_conflict_do_nothing(constraint="uq_events_sent_once"), events)
