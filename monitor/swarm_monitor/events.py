"""Reads Claude Code's telemetry (OTLP logs, sent as JSON) and keeps only what this service measures.

Every event Claude Code sends carries the person's email, account and organisation, and some can carry
prompts, commands and paths. So this is a list of what to keep, never of what to remove: a field that is
not named in FIELDS is dropped here, before it reaches the database.
"""

import re
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

NAMES = ("api_request", "api_error", "api_refusal", "tool_result", "tool_decision")

# Claude Code's name for a field -> its column.
FIELDS = {
    "agent_id": "agent_id",
    "model": "model",
    "tool_name": "tool",
    "error_type": "error_type",
    "request_status": "request_status",
    "decision": "decision",
    "duration_ms": "duration_ms",
    "ttft_ms": "ttft_ms",
    "input_tokens": "input_tokens",
    "output_tokens": "output_tokens",
    "cache_read_tokens": "cache_read_tokens",
    "cache_creation_tokens": "cache_creation_tokens",
    "cost_usd_micros": "cost_micros",
    "status_code": "status_code",
    "attempt": "attempt",
    "success": "success",
    "server_fallback_hop": "fallback_hop",
}
WORDS = {"agent_id", "model", "tool_name", "error_type", "request_status", "decision"}
FLAGS = {"success", "server_fallback_hop"}

# A name has no spaces or slashes, so a sentence, a command or a path cannot pass as one.
WORD = re.compile(r"[\w.:@\[\]-]{1,100}", re.ASCII)
LARGEST = 2**53
EPOCH = datetime(1970, 1, 1, tzinfo=UTC)


def _word(value: object) -> str | None:
    if value is None:
        return None
    return value if isinstance(value, str) and WORD.fullmatch(value) else "other"


def _number(value: object) -> int | None:
    """A whole number, 0 or more. Claude Code sends some as text, and OTLP allows that for all."""
    if isinstance(value, str) and re.fullmatch(r"[0-9]{1,16}", value):
        value = int(value)
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    if isinstance(value, bool) or not isinstance(value, int):
        return None
    return value if 0 <= value <= LARGEST else None


def _flag(value: object) -> bool | None:
    return {"true": True, "false": False}.get(str(value).lower())


def _list(parent: object, key: str) -> list:
    value = parent.get(key) if isinstance(parent, dict) else None
    return value if isinstance(value, list) else []


def _records(body: object) -> Iterator[dict]:
    for resource in _list(body, "resourceLogs"):
        for scope in _list(resource, "scopeLogs"):
            for record in _list(scope, "logRecords"):
                if isinstance(record, dict):
                    yield record


def _attributes(record: dict) -> dict[str, object]:
    found = {}
    for item in _list(record, "attributes"):
        if isinstance(item, dict) and isinstance(item.get("key"), str) and isinstance(item.get("value"), dict):
            found[item["key"]] = next(iter(item["value"].values()), None)
    return found


def _event(record: dict) -> dict | None:
    sent = _attributes(record)
    name, session, sequence = sent.get("event.name"), sent.get("session.id"), _number(sent.get("event.sequence"))
    nanoseconds = record.get("timeUnixNano")
    if name not in NAMES or sequence is None or not isinstance(session, str) or not WORD.fullmatch(session):
        return None
    try:
        at = EPOCH + timedelta(microseconds=int(nanoseconds) // 1000)
    except (TypeError, ValueError, OverflowError):
        return None
    event = {"name": name, "at": at, "session_id": session, "sequence": sequence}
    for field, column in FIELDS.items():
        read = _word if field in WORDS else _flag if field in FLAGS else _number
        event[column] = read(sent.get(field))
    return event


def events_in(body: object) -> list[dict]:
    """The events worth keeping in one telemetry batch. Anything else, or anything broken, is left out."""
    return [event for record in _records(body) if (event := _event(record))]
