import { parseRunLine, type RunEvent } from './runEvents';

export interface RunStream {
  /** connecting: not heard from the lab kit yet. live: connected. lost: the connection dropped. */
  state: 'connecting' | 'live' | 'lost';
  events: readonly RunEvent[];
  /** Lines of the run file that could not be read. */
  skipped: number;
  /** Goes up each time the run starts again, so the player can go back to the beginning. */
  generation: number;
}

export type StreamAction = { type: 'opened' } | { type: 'lines'; lines: readonly string[] } | { type: 'reset' } | { type: 'lost' };

export const emptyStream: RunStream = { state: 'connecting', events: [], skipped: 0, generation: 0 };

/** What the lab view knows about a run, updated as the stream speaks. */
export function streamReducer(stream: RunStream, action: StreamAction): RunStream {
  switch (action.type) {
    case 'opened':
      // Every connection sends the whole run from its first line, so start clean.
      return { state: 'live', events: [], skipped: 0, generation: stream.events.length > 0 ? stream.generation + 1 : stream.generation };
    case 'reset':
      return { state: 'live', events: [], skipped: 0, generation: stream.generation + 1 };
    case 'lost':
      return { ...stream, state: 'lost' };
    case 'lines': {
      const events = [...stream.events];
      let skipped = stream.skipped;
      for (const line of action.lines) {
        const parsed = parseRunLine(line);
        if (parsed.ok) events.push(parsed.event);
        else if (!parsed.quiet) skipped += 1;
      }
      return { ...stream, state: 'live', events, skipped };
    }
  }
}

export interface RunSummary {
  name: string;
  events: number;
  /** Seconds since 1970, by the lab machine's clock. */
  modified: number;
  current: boolean;
}

/** Reads the lab kit's list of runs. Anything unexpected is left out. */
export function runsFromResponse(body: unknown): RunSummary[] {
  if (!Array.isArray(body)) return [];
  return body.flatMap((item) => {
    if (typeof item !== 'object' || item === null) return [];
    const { name, events, modified, current } = item as Record<string, unknown>;
    if (typeof name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(name)) return [];
    return [{ name, events: typeof events === 'number' ? events : 0, modified: typeof modified === 'number' ? modified : 0, current: current === true }];
  });
}

export const runAddress = (name: string) => `?run=${name}`;
/** The name that means "whichever run was started last". */
export const CURRENT_RUN = 'current';
