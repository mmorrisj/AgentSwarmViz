// Draws one chart: a line or a stack of columns for each model, step by step through the time shown.

import { runs, stepName, ticks } from './numbers.js'

const EDGE = { left: 60, right: 12, top: 10, bottom: 26 }
const BAR = { widest: 24, share: 0.7, gap: 2, corner: 4 }
const LABEL_WIDTH = 64
const DOT = 4

const SVG = 'http://www.w3.org/2000/svg'
const tooltip = document.getElementById('tooltip')

function draw(parent, name, attributes, text) {
  const element = document.createElementNS(SVG, name)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value)
  if (text !== undefined) element.textContent = text
  parent.append(element)
  return element
}

export function add(parent, name, text, className) {
  const element = document.createElement(name)
  if (text !== undefined) element.textContent = text
  if (className) element.className = className
  parent.append(element)
  return element
}

/** A table whose cells are text, except that a cell may be a function that fills it in. */
export function table(parent, heads, rows) {
  const made = add(parent, 'table')
  const top = add(add(made, 'thead'), 'tr')
  for (const head of heads) add(top, 'th', head).scope = 'col'
  const body = add(made, 'tbody')
  for (const row of rows) {
    const line = add(body, 'tr')
    row.forEach((cell, i) => {
      const box = add(line, i === 0 ? 'th' : 'td', typeof cell === 'function' ? undefined : cell)
      if (i === 0) box.scope = 'row'
      if (typeof cell === 'function') cell(box)
    })
  }
}

/** A column with its top corners rounded, or a plain one inside a stack. */
function bar(x, y, width, height, rounded) {
  const r = rounded ? Math.min(BAR.corner, height, width / 2) : 0
  return `M${x} ${y + height}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + width - r}Q${x + width} ${y} ${x + width} ${y + r}V${y + height}Z`
}

/**
 * series: [{ name, className, values }], with one value (or null) for each step.
 * show(value) words a value, and axis(value, step) words one on the axis.
 */
export function chart(parent, { label, kind, time, steps, series, show, axis = show, whole = false, empty }) {
  const wasOpen = parent.querySelector('details')?.open ?? false
  parent.replaceChildren()
  const totals = Array.from({ length: steps }, (_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0))
  const largest = Math.max(0, ...(kind === 'bars' ? totals : series.flatMap((s) => s.values)))
  if (kind === 'bars' ? largest === 0 : series.every((s) => s.values.every((v) => v === null))) {
    add(parent, 'p', empty, 'nothing')
    return
  }

  const box = add(parent, 'div', undefined, 'chart')
  const svg = draw(box, 'svg', { tabindex: 0, role: 'group', 'aria-label': `${label}. Use the left and right arrow keys to read each step, or open the numbers below.` })
  const named = (i) => stepName(time, i, true) + (i === steps - 1 ? ' (so far)' : '')
  const marks = ticks(largest, whole)
  const top = marks.at(-1)
  let layout
  let chosen = null

  function render() {
    const { width, height } = svg.getBoundingClientRect()
    if (!width) return // Taken off the page, or not on it yet.
    svg.replaceChildren()
    const floor = height - EDGE.bottom
    const slot = (width - EDGE.left - EDGE.right) / steps
    const middle = (i) => EDGE.left + (i + 0.5) * slot
    const y = (value) => floor - (value / top) * (floor - EDGE.top)
    layout = { slot, middle, floor }
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`)

    for (const mark of marks) {
      draw(svg, 'line', { class: mark === 0 ? 'baseline' : 'grid', x1: EDGE.left, x2: width - EDGE.right, y1: y(mark), y2: y(mark) })
      draw(svg, 'text', { x: EDGE.left - 8, y: y(mark) + 4, 'text-anchor': 'end' }, axis(mark, marks[1]))
    }
    const every = time.every * Math.max(1, Math.ceil(LABEL_WIDTH / (slot * time.every)))
    for (let i = 0; i < steps; i += every) {
      draw(svg, 'text', { x: middle(i), y: height - 6, 'text-anchor': 'middle' }, stepName(time, i))
    }
    layout.band = draw(svg, 'rect', { class: 'band', y: EDGE.top, height: floor - EDGE.top, width: slot, visibility: 'hidden' })

    if (kind === 'bars') {
      const wide = Math.min(BAR.widest, slot * BAR.share)
      for (let i = 0; i < steps; i++) {
        let base = 0
        const shown = series.filter((s) => s.values[i] > 0)
        shown.forEach((s, n) => {
          const from = y(base)
          base += s.values[i]
          const last = n === shown.length - 1
          const tall = Math.max(1, from - y(base) - (last ? 0 : BAR.gap))
          draw(svg, 'path', { class: `bar ${s.className}`, d: bar(middle(i) - wide / 2, from - tall, wide, tall, last) })
        })
      }
    } else {
      for (const s of series) {
        for (const run of runs(s.values)) {
          const points = run.map((i) => `${middle(i)},${y(s.values[i])}`).join(' ')
          draw(svg, 'polyline', { class: `line ${s.className}`, points })
          // A dot marks where a line ends, and is all there is to see of a step on its own.
          const end = run.at(-1)
          draw(svg, 'circle', { class: `dot ${s.className}`, cx: middle(end), cy: y(s.values[end]), r: DOT + 1 })
        }
      }
    }
    if (chosen !== null) mark(chosen)
  }

  function mark(i) {
    layout.band.setAttribute('x', layout.middle(i) - layout.slot / 2)
    layout.band.setAttribute('visibility', 'visible')
  }

  function choose(i) {
    chosen = Math.min(steps - 1, Math.max(0, i))
    mark(chosen)
    tooltip.replaceChildren()
    add(tooltip, 'p', named(chosen))
    const present = series.filter((s) => s.values[chosen] !== null)
    if (!present.length) add(tooltip, 'div', 'No requests')
    for (const s of present) {
      const row = add(tooltip, 'div')
      add(row, 'span', undefined, `stroke ${s.className}`)
      add(row, 'b', show(s.values[chosen]))
      add(row, 'span', s.name)
    }
    tooltip.hidden = false
    const at = svg.getBoundingClientRect()
    const x = at.left + layout.middle(chosen) + layout.slot / 2 + 8
    const fits = x + tooltip.offsetWidth < document.documentElement.clientWidth
    const left = fits ? x : at.left + layout.middle(chosen) - layout.slot / 2 - 8 - tooltip.offsetWidth
    tooltip.style.left = `${Math.max(0, left)}px`
    tooltip.style.top = `${Math.max(0, at.top + EDGE.top)}px`
  }

  function leave() {
    chosen = null
    layout.band.setAttribute('visibility', 'hidden')
    tooltip.hidden = true
  }

  svg.addEventListener('pointermove', (event) => {
    choose(Math.floor((event.clientX - svg.getBoundingClientRect().left - EDGE.left) / layout.slot))
  })
  svg.addEventListener('pointerleave', leave)
  svg.addEventListener('focus', () => svg.matches(':focus-visible') && choose(steps - 1))
  svg.addEventListener('blur', leave)
  svg.addEventListener('keydown', (event) => {
    const now = chosen ?? steps - 1
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: steps - 1, Escape: null }[event.key]
    if (next === undefined) return
    event.preventDefault()
    if (next === null) leave()
    else choose(next)
  })
  new ResizeObserver(render).observe(svg)
  render()

  const numbers = add(parent, 'details')
  numbers.open = wasOpen
  add(numbers, 'summary', 'Show the numbers')
  const rows = Array.from({ length: steps }, (_, i) => i).filter((i) => series.some((s) => s.values[i] !== null))
  const scroll = add(numbers, 'div', undefined, 'scroll')
  scroll.tabIndex = 0
  table(
    scroll,
    ['When', ...series.map((s) => s.name)],
    rows.map((i) => [named(i), ...series.map((s) => (s.values[i] === null ? '–' : show(s.values[i])))]),
  )
}
