"""What is kept from a telemetry batch, and what never is."""

import json
from datetime import UTC, datetime

from swarm_monitor.events import FIELDS, events_in

from .conftest import batch


def only(event):
    found = events_in(batch(event))
    assert len(found) == 1
    return found[0]


def test_a_real_session_keeps_its_requests_and_tools(session):
    found = events_in(session)
    names = [e["name"] for e in found]
    assert (names.count("api_request"), names.count("tool_result"), names.count("tool_decision")) == (6, 4, 4)
    first = next(e for e in found if e["name"] == "api_request")
    assert (first["model"], first["duration_ms"], first["ttft_ms"]) == ("claude-opus-5-6", 1170, 777)
    assert (first["cost_micros"], first["cache_read_tokens"]) == (134210, 13890)
    assert first["at"] == datetime(2026, 12, 24, 13, 38, 47, 23000, tzinfo=UTC)
    # Claude Code sends some numbers and flags as text.
    failed = next(e for e in found if e["success"] is False)
    assert (failed["tool"], failed["duration_ms"], failed["error_type"]) == ("Bash", 11, "ShellError")


def test_no_identity_or_text_is_kept(session):
    for record in session["resourceLogs"][0]["scopeLogs"][0]["logRecords"]:
        for key in (
            "prompt",
            "response",
            "error",
            "tool_input",
            "tool_parameters",
            "full_command",
            "workspace.host_paths",
        ):
            record["attributes"].append({"key": key, "value": {"stringValue": "my secret plan"}})
    kept = json.dumps(events_in(session), default=str)
    for private in (
        "secret",
        "learner@example.com",
        "fake-user-id",
        "user_fake",
        "0000000000aa",
        "0000000000bb",
        "cse_fake",
    ):
        assert private not in kept


def test_text_in_a_field_meant_for_a_name_is_not_kept():
    odd = {
        "event.name": "tool_result",
        "tool_name": "cat /home/me/secret.txt",
        "error_type": "could not read secret",
        "success": "maybe",
    }
    event = only(odd)
    assert (event["tool"], event["error_type"], event["success"]) == ("other", "other", None)
    assert only({"event.name": "tool_result", "tool_name": "x" * 500})["tool"] == "other"


def test_a_number_that_is_not_one_is_left_out():
    event = only(
        {
            "event.name": "api_request",
            "duration_ms": "soon",
            "input_tokens": -5,
            "output_tokens": 10**30,
            "cost_usd_micros": True,
        }
    )
    assert [event[k] for k in ("duration_ms", "input_tokens", "output_tokens", "cost_micros")] == [None] * 4


def test_other_events_and_broken_ones_are_skipped():
    assert events_in(batch({"event.name": "plugin_loaded"}, {"event.name": "user_prompt"})) == []
    assert events_in(batch({"event.name": "api_request"}, session_id="")) == []
    for broken in (
        {},
        {"resourceLogs": None},
        {"resourceLogs": [{"scopeLogs": [{"logRecords": [None, {}, {"attributes": 3}]}]}]},
        {"resourceLogs": 7},
    ):
        assert events_in(broken) == []


def test_every_event_has_the_same_fields():
    assert set(only({"event.name": "api_error"})) == {"name", "at", "session_id", "sequence", *FIELDS.values()}
