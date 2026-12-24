import type { LessonScript, TimelineEvent } from '../lessons/types';
import { agentsIn, durationOf } from './sceneAt';
import { allowedFor, harnessOf } from './stations';

/** Trims float noise so messages read "3.6s", not "3.6000000000000001s". */
const seconds = (t: number) => `${Number(t.toFixed(3))}s`;

/**
 * Checks a script for mistakes an author could make, and explains each one in
 * plain words: where it is and what to change. An empty list means no
 * problems were found. Events are numbered from 1, in the order written.
 */
export function validateScript(script: LessonScript): string[] {
  const out: string[] = [];
  const ids = script.layout.agents.map((a) => a.id);
  const known = new Set(ids);

  for (const id of known) {
    if (ids.filter((other) => other === id).length > 1) {
      out.push(`The layout has more than one agent with the id "${id}". Give each agent its own id.`);
    }
  }

  const harnesses = new Map((script.layout.harnesses ?? []).map((h) => [h.id, h]));
  for (const h of harnesses.values()) {
    for (const id of h.around) {
      if (!known.has(id)) out.push(`The harness "${h.id}" is drawn round an agent called "${id}", but the layout has no agent with that id.`);
    }
    if (h.around.length === 0) out.push(`The harness "${h.id}" is drawn round no agents. List the agents it runs.`);
    const names = (h.shelf ?? []).map((item) => item.name);
    for (const name of new Set(names)) {
      if (names.filter((n) => n === name).length > 1) out.push(`The harness "${h.id}" has more than one shelf item called "${name}". Give each its own name.`);
    }
  }
  for (const agent of script.layout.agents) {
    if (!agent.tools) continue;
    const shelf = harnessOf(script.layout, agent.id)?.shelf;
    if (!shelf) out.push(`The agent "${agent.id}" lists the tools it may use, but no harness with a shelf runs it.`);
    for (const tool of agent.tools) {
      if (shelf && !shelf.some((item) => item.name === tool)) out.push(`The agent "${agent.id}" may use "${tool}", but its harness's shelf has nothing called that.`);
    }
  }
  const running = new Set<string>();

  // Walk events in time order (the order they will play in), keeping their written numbers for messages.
  const inOrder = script.events
    .map((event, index) => ({ event, label: `Event ${index + 1} (${event.type} at ${seconds(event.t)})`, index }))
    .sort((a, b) => a.event.t - b.event.t || a.index - b.index);

  const spawned = new Set<string>();
  const parentOf = new Map<string, string | undefined>();
  let batonHolder: string | undefined;

  for (const { event, label } of inOrder) {
    const end = event.t + durationOf(event);
    if (event.t < 0) out.push(`${label} starts before 0. Event times count up from 0.`);
    if (end > script.duration) {
      out.push(`${label} finishes at ${seconds(end)}, after the script's duration of ${seconds(script.duration)}. Move the event earlier or make the duration longer.`);
    }

    const unknown = agentsIn(event).filter((id) => !known.has(id));
    for (const id of unknown) {
      out.push(`${label} names an agent called "${id}", but the layout has no agent with that id. Add it to the layout or fix the name.`);
    }
    if (unknown.length > 0) continue;

    if (event.type === 'harness_started' || event.type === 'harness_stopped' || event.type === 'harness_folded') {
      if (!harnesses.has(event.harness)) {
        out.push(`${label} names a harness called "${event.harness}", but the layout has no harness with that id. Add it to layout.harnesses or fix the name.`);
      } else if (event.type === 'harness_started') {
        if (running.has(event.harness)) out.push(`${label}: the harness "${event.harness}" is already running.`);
        running.add(event.harness);
      } else {
        if (!running.has(event.harness)) out.push(`${label}: the harness "${event.harness}" stops before it has started.`);
        running.delete(event.harness);
      }
      continue;
    }

    if (event.type === 'request_received' || event.type === 'answer_sent') {
      const h = harnesses.get(event.harness);
      if (!h) out.push(`${label} names a harness called "${event.harness}", but the layout has no harness with that id.`);
      else if (!h.ports) out.push(`${label}: the harness "${event.harness}" has no ports. Add ports: true to it in the layout.`);
      else if (!h.around.includes(event.agent)) out.push(`${label}: the harness "${event.harness}" does not run the agent "${event.agent}".`);
    }
    const allowed = 'agent' in event ? allowedFor(script.layout, event.agent) : [];
    const shelf = 'agent' in event ? harnessOf(script.layout, event.agent)?.shelf : undefined;
    if (event.type === 'skill_loaded') {
      const item = shelf?.find((s) => s.name === event.skill);
      if (!item || item.kind !== 'skill') out.push(`${label}: there is no skill called "${event.skill}" on the shelf of the harness that runs "${event.agent}".`);
      else if (!allowed.includes(event.skill)) out.push(`${label}: "${event.agent}" is not allowed to use the skill "${event.skill}".`);
    }
    if (event.type === 'tool_call' && shelf) {
      const item = shelf.find((s) => s.name === event.tool);
      if (!item || item.kind !== 'tool') out.push(`${label}: there is no tool called "${event.tool}" on the shelf of the harness that runs "${event.agent}".`);
      else if (!allowed.includes(event.tool)) out.push(`${label}: "${event.agent}" is not allowed to use the tool "${event.tool}".`);
    }
    if (event.type === 'tool_call') {
      const h = harnessOf(script.layout, event.agent);
      if (h?.gate && !event.gate) out.push(`${label}: the harness "${h.id}" has a gate, so say what it decides about this call: gate: 'allowed', 'asked' or 'refused'.`);
      if (event.gate === 'held') out.push(`${label}: gate: 'held' is only for recorded runs. Use 'refused', which shows the whole refusal.`);
      if (event.gate && !h?.gate) out.push(`${label}: the harness that runs "${event.agent}" has no gate to decide on this call. Add gate to it in the layout.`);
      if (event.gate === 'asked' && h?.caller?.kind !== 'person') out.push(`${label}: the gate asks first, but the harness has no person to ask. Give it a caller of the kind "person".`);
    }
    if (event.type === 'tools_granted' && !shelf) out.push(`${label}: "${event.agent}" has no harness with a shelf, so there are no tools to light up.`);

    if (event.type === 'agent_spawned') {
      if (event.parent !== undefined && !spawned.has(event.parent)) out.push(notYet(label, event.parent));
      spawned.add(event.agent);
      parentOf.set(event.agent, event.parent);
      continue;
    }
    for (const id of agentsIn(event)) if (!spawned.has(id)) out.push(notYet(label, id));

    out.push(...checkRules(event, label, parentOf, batonHolder));
    if (event.type === 'handoff') batonHolder = event.to;
  }

  out.push(...checkSteps(script, known));
  return out;
}

const notYet = (label: string, id: string) =>
  `${label} uses the agent "${id}" before it is spawned. Add an agent_spawned event for "${id}" at or before this time.`;

function checkRules(event: TimelineEvent, label: string, parentOf: Map<string, string | undefined>, batonHolder: string | undefined): string[] {
  if (event.type === 'handoff' && event.from !== undefined && event.from !== batonHolder) {
    const holder = batonHolder === undefined ? 'nobody holds it yet' : `"${batonHolder}" holds it`;
    return [`${label}: "${event.from}" does not hold the baton (${holder}). Only the agent holding the baton can hand it over.`];
  }
  if (event.type === 'retry' && parentOf.get(event.agent) === undefined) {
    return [`${label}: the agent "${event.agent}" has no parent to send its brief again. Give it a parent when it is spawned.`];
  }
  return [];
}

function checkSteps(script: LessonScript, known: Set<string>): string[] {
  const out: string[] = [];
  const { steps, duration } = script;
  if (steps.length === 0) return ['The script has no steps. Add at least one step, starting at 0, with a caption.'];
  if (steps[0].at !== 0) out.push(`The first step must start at 0, but it starts at ${seconds(steps[0].at)}.`);

  steps.forEach((step, i) => {
    const label = `Step ${i + 1} ("${step.id}")`;
    if (i > 0 && step.at <= steps[i - 1].at) out.push(`${label} starts before the step in front of it. List steps in the order they play.`);
    if (step.at > duration) out.push(`${label} starts at ${seconds(step.at)}, after the script ends at ${seconds(duration)}.`);
    if (step.caption.trim() === '') out.push(`${label} has no caption. Every step needs one or two plain sentences.`);
    const sentences = step.caption.split(/[.!?]+(?=\s+[A-Z]|\s*$)/).filter((part) => part.trim() !== '').length;
    if (sentences > 2) out.push(`${label}: the caption has ${sentences} sentences. Keep each caption to one or two, or split the step.`);
    for (const tag of step.tags ?? []) {
      if (!known.has(tag.agent)) out.push(`${label} tags an agent called "${tag.agent}", but the layout has no agent with that id.`);
    }
    for (const id of step.hide ?? []) {
      if (!known.has(id)) out.push(`${label} hides an agent called "${id}", but the layout has no agent with that id.`);
    }
    for (const id of step.highlight ?? []) {
      if (!known.has(id)) out.push(`${label} highlights an agent called "${id}", but the layout has no agent with that id.`);
    }
  });
  return out;
}
