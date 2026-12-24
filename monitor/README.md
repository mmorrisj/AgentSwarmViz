# Swarm monitor

Collects Claude Code's own telemetry in Postgres and adds it up across
sessions: which model was slow or failed, what it cost, and which tools went
wrong. The viewer and `swarm report` look at one session; this looks at all of
them. It is for a development machine, and is not part of the lab kit.

## Run it

You need [uv](https://docs.astral.sh/uv/) and Postgres 16. With Docker:

```bash
docker compose up -d --wait
```

With a Postgres of your own, give its address instead:

```bash
export MONITOR_DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST/DATABASE
```

Then start the service. It creates or updates its table by itself.

```bash
uv run swarm-monitor
```

In another terminal, start Claude Code with its telemetry pointed at it:

```bash
export CLAUDE_CODE_ENABLE_TELEMETRY=1
export OTEL_LOGS_EXPORTER=otlp
export OTEL_EXPORTER_OTLP_PROTOCOL=http/json
export OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4318
claude
```

This works together with `--settings ~/swarm-hooks.json`, so a session can be
watched live and measured at the same time. If your organisation manages Claude
Code's telemetry settings, those win.

Then open `http://127.0.0.1:4318` for the charts: response time, failures and
cost over time, with the models side by side. The page loads nothing from other
sites, so it also works offline. It refreshes every minute, except while you
are reading a chart or a table.

![The charts page, with made-up data](../docs/screenshots/monitor-charts.png)

The same numbers as JSON, for the last 24 hours:

```bash
curl -s http://127.0.0.1:4318/api/summary | python3 -m json.tool
```

Add `?since=2027-01-01T00:00:00Z&until=2027-01-08T00:00:00Z` for another
stretch of time. `/api/trends` gives them step by step, with `step_hours=1` or
`step_hours=24`. The address `http://127.0.0.1:4318/docs` lists everything the
API can do.

## What the numbers mean

| Field | Meaning |
|---|---|
| `failed` (model) | Requests Claude Code gave up on after its own retries. One that worked on the second try is not a failure. |
| `broken` | Answers that broke off part way. Claude Code then tries again, which counts as another request. |
| `cancelled` | Requests Claude Code stopped before the answer ended. |
| `refused` | Answers the model declined to give, unless another model then answered. |
| `typical_ms`, `slow_ms` | The median, and the time 95 in 100 were faster than. For models, completed requests only. |
| `typical_first_ms` | The median time until the answer started. |
| `cache_share` | How much of the text sent was read from the cache, from 0 to 1. |
| `cost_usd` | Claude Code's own estimate, not a bill. |
| `denied` (tool) | Calls that were not allowed, by a rule or by you. |

A web page that answers with an error such as 404 counts as a success here,
because Claude Code's telemetry reports it as one. `swarm report` counts it as
a failure.

## Privacy

Every event Claude Code sends carries your email address, account and
organisation, and with some settings also prompts and commands. The service
keeps only the fields listed in `FIELDS` in `swarm_monitor/events.py`: names,
numbers, times and session IDs. Everything else is dropped before it reaches
the database, whatever Claude Code's settings are, and no column can hold free
text. A name with a space or a slash in it is stored as `other`.

It listens on this machine only and has no sign-in. Do not open it to a
network: collecting other people's sessions needs access control, a rule for how
long data is kept, and their organisation's approval first. It is also not an
audit log, because whoever runs Claude Code can switch telemetry off.

## Develop

The tests empty their database, so its name must end in `_test`:

```bash
docker compose exec postgres createdb -U monitor monitor_test
```

```bash
export MONITOR_TEST_DATABASE_URL=postgresql+psycopg://monitor:monitor@127.0.0.1/monitor_test
```

```bash
uv run pytest
```

```bash
node --test tests/*.test.js
```

```bash
uv run ruff check . && uv run ruff format --check .
```

After changing `Event` in `db.py`, write a migration and read it through:

```bash
uv run alembic revision --autogenerate -m "What changed"
```

`tests/session.json` is a real session's telemetry, with every ID and identity
replaced by a made-up one.
