// Asks the service for the time chosen and lays out what it says.

import { add, chart, table } from './chart.js'
import { axisDuration, axisMoney, columns, count, duration, money, period, share } from './numbers.js'

const REFRESH = 60_000
const NAMED = 6
const HOW_TO_START = `Nothing was recorded in this time. To send a session here, start Claude Code with:
CLAUDE_CODE_ENABLE_TELEMETRY=1
OTEL_LOGS_EXPORTER=otlp
OTEL_EXPORTER_OTLP_PROTOCOL=http/json
OTEL_EXPORTER_OTLP_ENDPOINT=${location.origin}`

const $ = (id) => document.getElementById(id)
const controls = $('controls')
let asked = 0

async function ask(address, query) {
  const response = await fetch(`${address}?${new URLSearchParams(query)}`)
  if (!response.ok) throw new Error((await response.json().catch(() => ({}))).detail ?? `The service answered ${response.status}.`)
  return response.json()
}

async function load() {
  const time = period(new FormData(controls).get('days'), new Date())
  const span = { since: time.since.toISOString(), until: time.until.toISOString() }
  const mine = ++asked
  $('results').classList.add('loading')
  try {
    const [summary, trends] = await Promise.all([
      ask('/api/summary', span),
      ask('/api/trends', { ...span, step_hours: time.step }),
    ])
    // A slow answer to an earlier choice must not replace a later one.
    if (mine !== asked) return
    show(time, summary, trends)
  } catch (error) {
    if (mine !== asked) return
    const reason = error instanceof TypeError ? 'The service is not answering.' : error.message
    $('message').textContent = `${reason} Trying again every minute.${$('results').hidden ? '' : ' These numbers are from before.'}`
  }
  $('results').classList.remove('loading')
}

function show(time, summary, trends) {
  const nothing = summary.sessions === 0
  $('tooltip').hidden = true
  $('message').textContent = nothing ? HOW_TO_START : ''
  $('results').hidden = nothing
  if (nothing) return

  // A model's colour is its place in this list, which does not depend on the time chosen.
  const colour = (name) => `m${trends.models.slice(0, NAMED).indexOf(name) + 1 || NAMED + 1}`
  const steps = columns(time)
  const used = trends.models.filter((name) => trends.points.some((p) => p.model === name))
  const stepOf = (at) => Math.round((new Date(at) - time.since) / (time.step * 3_600_000))
  const series = (field) =>
    used.map((name) => {
      const values = Array(steps).fill(null)
      for (const point of trends.points) if (point.model === name) values[stepOf(point.at)] = point[field]
      return { name, className: colour(name), values }
    })

  const total = (field) => summary.models.reduce((sum, model) => sum + model[field], 0)
  $('totals').replaceChildren()
  for (const [name, value] of [
    ['Sessions', count(summary.sessions)],
    ['Requests', count(total('requests'))],
    ['Failed requests', count(total('failed'))],
    ['Estimated cost', money(total('cost_usd'))],
  ]) {
    const tile = add($('totals'), 'div')
    add(tile, 'dt', name)
    add(tile, 'dd', value)
  }

  $('legend').replaceChildren()
  for (const name of used) {
    const item = add($('legend'), 'li')
    add(item, 'span', undefined, `key ${colour(name)}`)
    item.append(name)
  }

  const common = { time, steps }
  chart($('times'), { ...common, label: 'Response time', kind: 'lines', series: series('typical_ms'), show: duration, axis: axisDuration, empty: 'No requests were completed in this time.' })
  chart($('failures'), { ...common, label: 'Failed requests', kind: 'bars', series: series('failed'), show: count, whole: true, empty: 'None failed in this time.' })
  chart($('costs'), { ...common, label: 'Estimated cost', kind: 'bars', series: series('cost_usd'), show: money, axis: axisMoney, empty: 'Nothing was spent in this time.' })

  fill('models', summary.models, 'No requests in this time.', ['Model', 'Requests', 'Failed', 'Broken off', 'Cancelled', 'Refused', 'Typical', 'Slow', 'Answer starts', 'From cache', 'Cost'], (m) => [
    (cell) => {
      add(cell, 'span', undefined, `key ${colour(m.model)}`)
      cell.append(m.model)
    },
    count(m.requests), count(m.failed), count(m.broken), count(m.cancelled), count(m.refused),
    duration(m.typical_ms), duration(m.slow_ms), duration(m.typical_first_ms), share(m.cache_share), money(m.cost_usd),
  ])
  fill('tools', summary.tools, 'No tools were used in this time.', ['Tool', 'Calls', 'Failed', 'Not allowed', 'Typical', 'Slow'], (t) => [
    t.tool, count(t.calls), count(t.failed), count(t.denied), duration(t.typical_ms), duration(t.slow_ms),
  ])
  fill('errors', summary.errors, 'None failed in this time.', ['Model', 'HTTP status', 'Times'], (e) => [
    e.model, e.status === null ? 'no answer' : String(e.status), count(e.count),
  ])
}

function fill(id, rows, empty, heads, cells) {
  $(id).replaceChildren()
  if (rows.length) table($(id), heads, rows.map(cells))
  else add($(id), 'p', empty, 'nothing')
}

controls.addEventListener('change', () => {
  history.replaceState(null, '', `?days=${new FormData(controls).get('days')}`)
  load()
})
const wanted = [...controls.elements.days].find((choice) => choice.value === new URLSearchParams(location.search).get('days'))
if (wanted) wanted.checked = true
load()
// Not while someone is reading a chart or a table, because it would be redrawn under them.
const reading = () => !$('tooltip').hidden || $('results').contains(document.activeElement)
setInterval(() => document.hidden || reading() || load(), REFRESH)
document.addEventListener('visibilitychange', () => document.hidden || reading() || load())
