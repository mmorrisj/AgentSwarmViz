import { useEffect, useReducer } from 'react';
import { timings } from '../theme';
import { emptyStream, streamReducer, type RunStream } from './stream';

/**
 * Follows one run of the lab kit as it is recorded. The lab kit sends every
 * line the run file already has, then each new line as it is written.
 */
export function useRun(name: string, follow = true): RunStream {
  const [stream, dispatch] = useReducer(streamReducer, emptyStream);

  useEffect(() => {
    // A recorded run built into the page has nothing to follow.
    if (!follow) return undefined;
    // The address is relative, so it works wherever the lab kit serves the viewer from.
    const source = new EventSource(`api/runs/${encodeURIComponent(name)}/events`);
    // A run that already exists arrives as a burst of lines. Gather them, then draw once.
    let waiting: string[] = [];
    let timer: number | undefined;
    const flush = () => {
      timer = undefined;
      const lines = waiting;
      waiting = [];
      if (lines.length > 0) dispatch({ type: 'lines', lines });
    };
    const drop = () => {
      window.clearTimeout(timer);
      timer = undefined;
      waiting = [];
    };

    source.onopen = () => {
      drop();
      dispatch({ type: 'opened' });
    };
    source.onmessage = (message) => {
      waiting.push(String(message.data));
      timer ??= window.setTimeout(flush, timings.live.batch * 1000);
    };
    source.addEventListener('reset', () => {
      drop();
      dispatch({ type: 'reset' });
    });
    // The browser keeps trying to reconnect by itself.
    source.onerror = () => dispatch({ type: 'lost' });

    return () => {
      drop();
      source.close();
    };
  }, [name, follow]);

  return stream;
}
