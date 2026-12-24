import copy
import json
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import make_url, text

from swarm_monitor.app import create_app
from swarm_monitor.db import make_engine, migrate

SESSION = json.loads((Path(__file__).parent / "session.json").read_text())


@pytest.fixture(scope="session")
def engine():
    url = os.environ.get("MONITOR_TEST_DATABASE_URL")
    if not url:
        pytest.fail("Set MONITOR_TEST_DATABASE_URL to an empty Postgres database whose name ends in _test.")
    if not (make_url(url).database or "").endswith("_test"):
        pytest.fail("The tests empty their database, so its name must end in _test.")
    engine = make_engine(url)
    migrate(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def client(engine):
    with engine.begin() as db:
        db.execute(text("TRUNCATE events RESTART IDENTITY"))
    with TestClient(create_app(engine), base_url="http://localhost") as client:
        yield client


@pytest.fixture
def session():
    """A real Claude Code session's telemetry, with every ID and identity replaced by a made-up one."""
    return copy.deepcopy(SESSION)


def batch(*events, session_id="s1", start=1_800_000_000_000):
    """A telemetry batch holding these events, one second apart."""
    records = []
    for i, event in enumerate(events):
        fields = {"session.id": session_id, "event.sequence": i, **event}
        attributes = [{"key": k, "value": {_kind(v): v}} for k, v in fields.items()]
        records.append({"timeUnixNano": str((start + i * 1000) * 1_000_000), "attributes": attributes})
    return {"resourceLogs": [{"scopeLogs": [{"logRecords": records}]}]}


def _kind(value):
    if isinstance(value, bool):
        return "boolValue"
    return {int: "intValue", float: "doubleValue"}.get(type(value), "stringValue")
