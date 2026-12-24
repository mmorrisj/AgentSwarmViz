// Turns numbers and times into what the page shows. Nothing here touches the page itself.

const NOTHING = '–'
const HOUR = 3_600_000

/** Round numbers from 0 to at least `largest`, for an axis. */
export function ticks(largest, whole = false) {
  if (!(largest > 0)) return [0, 1]
  const rough = largest / 5
  const size = 10 ** Math.floor(Math.log10(rough))
  let step = [1, 2, 5, 10].map((n) => n * size).find((n) => n >= rough * 0.999)
  if (whole) step = Math.max(1, Math.round(step))
  const last = Math.ceil(largest / step - 1e-9)
  return Array.from({ length: last + 1 }, (_, i) => Number((i * step).toPrecision(12)))
}

export function count(n) {
  return n.toLocaleString('en-GB')
}

export function duration(ms) {
  if (ms === null || ms === undefined) return NOTHING
  if (Math.round(ms) < 1000) return `${Math.round(ms)} ms`
  if (ms < 59_950) return `${(ms / 1000).toFixed(1)} s`
  const seconds = Math.round(ms / 1000)
  const rest = seconds % 60
  return `${Math.floor(seconds / 60)} min${rest ? ` ${rest} s` : ''}`
}

/** A time on an axis. `step` is the time between the ticks. */
export function axisDuration(ms, step) {
  if (!ms) return '0'
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(step % 1000 ? 1 : 0)} s`
}

export function money(usd) {
  if (!usd) return '$0'
  if (usd < 0.01) return 'under $0.01'
  return usd < 1000 ? `$${usd.toFixed(2)}` : `$${count(Math.round(usd))}`
}

/** An amount on an axis, with only as many decimals as the steps between the ticks need. */
export function axisMoney(usd, step) {
  const decimals = step >= 1 ? 0 : Math.max(2, -Math.floor(Math.log10(step)))
  return usd === 0 ? '$0' : `$${usd.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`
}

export function share(part) {
  return part === null || part === undefined ? NOTHING : `${Math.round(part * 100)}%`
}

/** The time a choice stands for. Steps begin on the hour, or at the reader's own midnight. */
export function period(days, now) {
  const [year, month, day] = [now.getFullYear(), now.getMonth(), now.getDate()]
  if (days === '1') return { since: new Date(year, month, day, now.getHours() - 23), until: now, step: 1, every: 4 }
  if (days === '7') return { since: new Date(year, month, day - 6), until: now, step: 24, every: 1 }
  return { since: new Date(year, month, day - 29), until: now, step: 24, every: 5 }
}

export function columns({ since, until, step }) {
  return Math.ceil((until - since) / (step * HOUR))
}

/** What to call a step. The middle of a day is used, so a change of the clocks cannot name the day before. */
export function stepName({ since, step }, i, long = false) {
  const start = new Date(since.getTime() + i * step * HOUR)
  const day = new Date(start.getTime() + (step === 24 ? 12 * HOUR : 0))
  const date = day.toLocaleDateString('en-GB', { weekday: long ? 'short' : undefined, day: 'numeric', month: 'short' })
  if (step === 24) return date
  const clock = (time) => time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  if (!long) return clock(start)
  return `${date}, ${clock(start)} to ${clock(new Date(start.getTime() + step * HOUR))}`
}

/** Which neighbours a line may join: the places that have a value, split where one is missing. */
export function runs(values) {
  const found = []
  values.forEach((value, i) => {
    if (value === null) return
    if (i > 0 && values[i - 1] !== null) found.at(-1).push(i)
    else found.push([i])
  })
  return found
}
