"""The service end to end, with a real Postgres."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect, text

from swarm_monitor.app import create_app
from swarm_monitor.db import Event, make_engine

from .conftest import batch

START = "2027-01-15T07:59:00Z"  # a minute before batch() starts
END = "2027-01-15T09:00:00Z"


def summary(client, since=START, until=END):
    response = client.get("/api/summary", params={"since": since, "until": until})
    assert response.status_code == 200, response.text
    return response.json()


def test_a_real_session_adds_up(client, session):
    assert client.post("/v1/logs", json=session).json() == {}
    found = summary(client, "2026-12-24T00:00:00Z", "2026-12-25T00:00:00Z")
    assert found["sessions"] == 1
    (model,) = found["models"]
    assert (model["model"], model["requests"], model["failed"]) == ("claude-opus-5-6", 6, 0)
    assert model["cost_usd"] == pytest.approx(0.277984)
    assert model["typical_ms"] == pytest.approx(1341.5)
    assert {t["tool"]: (t["calls"], t["failed"]) for t in found["tools"]} == {
        "Bash": (2, 1),
        "Read": (1, 0),
        "Agent": (1, 0),
    }


def test_sending_the_same_batch_again_changes_nothing(client, session):
    # Exporters send a batch again when they do not hear back.
    for _ in range(2):
        assert client.post("/v1/logs", json=session).status_code == 200
    assert summary(client, "2026-12-24T00:00:00Z", "2026-12-25T00:00:00Z")["models"][0]["requests"] == 6


def test_a_repeated_event_in_one_batch_is_stored_once(client):
    one = batch({"event.name": "api_request", "model": "m"})
    one["resourceLogs"] *= 2
    client.post("/v1/logs", json=one)
    assert summary(client)["models"][0]["requests"] == 1


def test_failures_of_each_kind_are_counted_apart(client):
    client.post(
        "/v1/logs",
        json=batch(
            {"event.name": "api_request", "model": "m", "duration_ms": 100},
            {"event.name": "api_request", "model": "m", "request_status": "failed", "duration_ms": 9000},
            {"event.name": "api_request", "model": "m", "request_status": "cancelled", "duration_ms": 9000},
            {"event.name": "api_error", "model": "m", "status_code": 529, "attempt": 11, "duration_ms": 9000},
            {"event.name": "api_error", "model": "m"},
            # A refusal comes with a completed request. One that another model then answered was never seen.
            {"event.name": "api_refusal", "model": "m", "server_fallback_hop": False},
            {"event.name": "api_refusal", "model": "m", "server_fallback_hop": True},
        ),
    )
    found = summary(client)
    (model,) = found["models"]
    # Claude Code tries again by itself after an answer that broke off, so that is not a failure yet.
    assert (model["requests"], model["failed"], model["broken"]) == (5, 2, 1)
    assert (model["cancelled"], model["refused"]) == (1, 1)
    # Only completed requests say how fast a model is.
    assert (model["typical_ms"], model["slow_ms"]) == (100, 100)
    assert found["errors"] == [{"model": "m", "status": 529, "count": 1}, {"model": "m", "status": None, "count": 1}]


def test_tools_count_refused_calls_and_their_times(client):
    client.post(
        "/v1/logs",
        json=batch(
            *(
                {"event.name": "tool_result", "tool_name": "Bash", "success": "true", "duration_ms": str(ms)}
                for ms in (10, 20, 30)
            ),
            {"event.name": "tool_decision", "tool_name": "Bash", "decision": "accept"},
            {"event.name": "tool_decision", "tool_name": "Bash", "decision": "reject"},
        ),
    )
    (tool,) = summary(client)["tools"]
    assert tool == {"tool": "Bash", "calls": 4, "failed": 0, "denied": 1, "typical_ms": 20, "slow_ms": 29}


def test_the_share_read_from_cache(client):
    client.post(
        "/v1/logs",
        json=batch(
            {
                "event.name": "api_request",
                "model": "m",
                "input_tokens": 10,
                "cache_read_tokens": 80,
                "cache_creation_tokens": 10,
                "output_tokens": 5,
            },
            {"event.name": "api_request", "model": "none"},
        ),
    )
    assert {m["model"]: m["cache_share"] for m in summary(client)["models"]} == {"m": 0.8, "none": None}


def test_only_the_time_asked_for_counts(client):
    client.post(
        "/v1/logs", json=batch({"event.name": "api_request", "model": "m"}, {"event.name": "api_request", "model": "m"})
    )
    assert summary(client, until="2027-01-15T08:00:01Z")["models"][0]["requests"] == 1
    assert summary(client, until="2027-01-15T07:59:30Z") == {
        "since": START,
        "until": "2027-01-15T07:59:30Z",
        "sessions": 0,
        "models": [],
        "errors": [],
        "tools": [],
    }


def test_times_that_make_no_sense_are_explained(client):
    assert client.get("/api/summary", params={"since": END, "until": START}).status_code == 422
    assert client.get("/api/summary", params={"since": "2027-01-15T08:00:00"}).status_code == 422  # no time zone
    assert client.get("/api/summary").status_code == 200


def test_it_refuses_what_it_cannot_read(client):
    protobuf = client.post("/v1/logs", content=b"\x0a\x01", headers={"Content-Type": "application/x-protobuf"})
    assert protobuf.status_code == 415
    assert "http/json" in protobuf.json()["detail"]
    broken = client.post("/v1/logs", content=b"{", headers={"Content-Type": "application/json"})
    assert broken.status_code == 400
    assert client.post("/v1/logs", json=[1]).status_code == 400


def test_a_web_page_elsewhere_cannot_use_it(client):
    # A page can point its own name at this machine. The browser still sends that name.
    assert client.get("/api/summary", headers={"Host": "evil.example"}).status_code == 400


def test_health_says_whether_the_database_answers(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_while_the_database_is_down_the_sender_is_asked_to_try_again():
    app = create_app(make_engine("postgresql+psycopg://monitor@127.0.0.1:1/none_test"))
    client = TestClient(app, base_url="http://localhost")  # Not started, so it does not migrate.
    # Senders of this telemetry try again after a 503, but not after a 500.
    assert client.post("/v1/logs", json=batch({"event.name": "api_error"})).status_code == 503
    assert client.get("/health").status_code == 503


def test_the_migrations_match_the_models(engine):
    columns = {c["name"]: c["nullable"] for c in inspect(engine).get_columns("events")}
    assert columns == {c.name: c.nullable for c in Event.__table__.columns}


def test_the_table_has_no_place_for_free_text(engine):
    with engine.connect() as db:
        kinds = (
            db.execute(text("SELECT DISTINCT data_type FROM information_schema.columns WHERE table_name = 'events'"))
            .scalars()
            .all()
        )
    assert not {"text", "json", "jsonb"} & set(kinds)
