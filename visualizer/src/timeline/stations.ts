/**
 * Harness stations: the fixed places on a harness frame that packets travel
 * to and from. A packet names them with ids like these, alongside agent ids
 * and MEMORY. Pure, so the timeline and the renderer agree on them.
 */
import type { HarnessLayout, Layout } from '../lessons/types';

export const inPort = (harness: string) => `@in:${harness}`;
export const outPort = (harness: string) => `@out:${harness}`;
export const shelfSpot = (harness: string, item: string) => `@shelf:${harness}:${item}`;

export type Station = { kind: 'in' | 'out'; harness: string } | { kind: 'shelf'; harness: string; item: string };

/** What a packet end names, if it is a station rather than an agent. */
export function parseStation(id: string): Station | null {
  const shelf = /^@shelf:([^:]+):(.+)$/.exec(id);
  if (shelf) return { kind: 'shelf', harness: shelf[1], item: shelf[2] };
  const port = /^@(in|out):(.+)$/.exec(id);
  return port ? { kind: port[1] as 'in' | 'out', harness: port[2] } : null;
}

/** The harness that runs this agent, if any. */
export function harnessOf(layout: Layout, agent: string): HarnessLayout | undefined {
  return layout.harnesses?.find((h) => h.around.includes(agent));
}

/** The shelf items an agent may use: the ones its layout lists, or else everything on its harness's shelf. */
export function allowedFor(layout: Layout, agent: string): string[] {
  const shelf = harnessOf(layout, agent)?.shelf ?? [];
  const listed = layout.agents.find((a) => a.id === agent)?.tools;
  return shelf.map((item) => item.name).filter((name) => listed === undefined || listed.includes(name));
}
