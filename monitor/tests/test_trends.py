"""How each model did, step by step through a stretch of time."""

import pytest

from .conftest import batch

START = "2027-01-15T08:00:00Z"  # when batch() starts
HOUR = 3_600_000
MS = 1_800_000_000_000


def trends(client, since=START, until="2027-01-15T12:00:00Z", step=1):
    response = client.get("/api/trends", params={"since": since, "until": until, "step_hours": step})
    assert response.status_code == 200, response.text
    return response.json()


def send(client, *events, hours=0.0, session="s1"):
    assert (
        client.post("/v1/logs", json=batch(*events, session_id=session, start=MS + int(hours * HOUR))).status_code
        == 200
    )


def request(model="m", ms=100, micros=500_000, **more):
    return {"event.name": "api_request", "model": model, "duration_ms": ms, "cost_usd_micros": micros, **more}


def test_each_step_adds_up_by_model(client):
    send(client, request(ms=100), request(ms=300), request(ms=9000, request_status="failed"), request("n", ms=50))
    send(client, {"event.name": "api_error", "model": "m"}, hours=2.5)
    found = trends(client)
    assert found["models"] == ["m", "n"]
    assert found["points"] == [
        {"at": START, "model": "m", "requests": 3, "failed": 0, "typical_ms": 200, "cost_usd": 1.5},
        {"at": START, "model": "n", "requests": 1, "failed": 0, "typical_ms": 50, "cost_usd": 0.5},
        {"at": "2027-01-15T10:00:00Z", "model": "m", "requests": 1, "failed": 1, "typical_ms": None, "cost_usd": 0},
    ]


def test_steps_are_counted_from_the_start_asked_for(client):
    # So that a day can begin at the reader's own midnight.
    send(client, request(), hours=1)
    (point,) = trends(client, since="2027-01-15T07:30:00Z", step=24)["points"]
    assert point["at"] == "2027-01-15T07:30:00Z"


def test_it_agrees_with_the_summary(client, session):
    client.post("/v1/logs", json=session)
    period = {"since": "2026-12-24T00:00:00Z", "until": "2026-12-25T00:00:00Z"}
    (model,) = client.get("/api/summary", params=period).json()["models"]
    (point,) = trends(client, **period, step=24)["points"]
    assert {k: point[k] for k in ("requests", "failed", "typical_ms", "cost_usd")} == {
        k: model[k] for k in ("requests", "failed", "typical_ms", "cost_usd")
    }


def test_only_the_most_used_models_are_named(client):
    for i in range(8):
        send(client, *[request(f"m{i}")] * (9 - i), hours=i / 100, session=f"s{i}")
    found = trends(client)
    assert found["models"] == ["m0", "m1", "m2", "m3", "m4", "m5", "Other models"]
    assert {p["model"]: p["requests"] for p in found["points"]}["Other models"] == 3 + 2


def test_a_model_keeps_its_place_whatever_the_stretch_of_time(client):
    # The page colours models by their place in this list.
    send(client, request("old"), hours=-48)
    send(client, request("new"))
    found = trends(client)
    assert found["models"] == ["old", "new"]
    assert [p["model"] for p in found["points"]] == ["new"]


@pytest.mark.parametrize(
    "wrong",
    [
        {"step_hours": 6},
        {"since": "2020-01-01T00:00:00Z", "until": "2027-01-01T00:00:00Z", "step_hours": 1},
        {"since": "2027-01-02T00:00:00Z", "until": "2027-01-01T00:00:00Z", "step_hours": 1},
    ],
)
def test_steps_that_make_no_sense_are_explained(client, wrong):
    assert client.get("/api/trends", params=wrong).status_code == 422


def test_the_page_and_its_files_are_served(client):
    page = client.get("/")
    assert page.status_code == 200
    assert "text/html" in page.headers["content-type"]
    assert "http" not in page.text.replace("http-equiv", "")  # Nothing comes from another site.
    for name in ("theme.css", "page.css", "page.js", "chart.js", "numbers.js"):
        assert client.get(f"/{name}").status_code == 200
