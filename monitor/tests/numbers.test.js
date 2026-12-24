import assert from 'node:assert/strict'
import test from 'node:test'
import { axisDuration, axisMoney, columns, count, duration, money, period, runs, share, stepName, ticks } from '../swarm_monitor/page/numbers.js'

test('ticks are round numbers that reach past the largest value', () => {
  assert.deepEqual(ticks(0), [0, 1])
  assert.deepEqual(ticks(3, true), [0, 1, 2, 3])
  assert.deepEqual(ticks(1, true), [0, 1])
  assert.deepEqual(ticks(870), [0, 200, 400, 600, 800, 1000])
  assert.deepEqual(ticks(0.13), [0, 0.05, 0.1, 0.15])
  for (const largest of [0.004, 7, 99, 101, 12345]) assert.ok(ticks(largest).at(-1) >= largest)
})

test('numbers read plainly', () => {
  assert.equal(duration(null), '–')
  assert.equal(duration(38.6), '39 ms')
  assert.equal(duration(999.7), '1.0 s')
  assert.equal(duration(1341.5), '1.3 s')
  assert.equal(duration(75_000), '1 min 15 s')
  assert.equal(duration(119_600), '2 min')
  assert.equal(money(0), '$0')
  assert.equal(money(0.004), 'under $0.01')
  assert.equal(money(0.278), '$0.28')
  assert.equal(money(1234.5), '$1,235')
  assert.equal(count(12345), '12,345')
  assert.equal(share(null), '–')
  assert.equal(share(0.7508), '75%')
  assert.equal(axisMoney(0.05, 0.05), '$0.05')
  assert.equal(axisMoney(0.002, 0.002), '$0.002')
  assert.equal(axisMoney(20, 10), '$20')
  assert.equal(axisDuration(0, 500), '0')
  assert.equal(axisDuration(500, 500), '500 ms')
  assert.equal(axisDuration(1000, 500), '1.0 s')
  assert.equal(axisDuration(10_000, 2000), '10 s')
  assert.equal(axisDuration(100_000, 50_000), '100 s')
})

test('each period starts on a whole hour or a local midnight', () => {
  const now = new Date(2027, 0, 15, 14, 25)
  assert.deepEqual(period('1', now), { since: new Date(2027, 0, 14, 15), until: now, step: 1, every: 4 })
  assert.deepEqual(period('7', now).since, new Date(2027, 0, 9))
  assert.deepEqual(period('30', now).since, new Date(2026, 11, 17))
  assert.equal(columns(period('1', now)), 24)
  assert.equal(columns(period('7', now)), 7)
  assert.equal(columns(period('30', now)), 30)
})

test('steps are named by their hour or their day', () => {
  const now = new Date(2027, 0, 15, 14, 25)
  assert.equal(stepName(period('1', now), 0), '15:00')
  assert.equal(stepName(period('1', now), 0, true), 'Thu 14 Jan, 15:00 to 16:00')
  assert.equal(stepName(period('7', now), 6), '15 Jan')
  assert.equal(stepName(period('7', now), 6, true), 'Fri 15 Jan')
})

test('a line breaks where there is nothing to show', () => {
  assert.deepEqual(runs([5, 6, null, 7, null, 0]), [[0, 1], [3], [5]])
  assert.deepEqual(runs([null]), [])
})
