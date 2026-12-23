import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { createPlayback } from '../timeline/playback';
import { usePlaybackClock } from '../timeline/usePlaybackClock';
import { CaptionPanel } from '../ui/CaptionPanel';
import { HOME_ADDRESS } from '../ui/LessonPicker';
import { PlayerFrame } from '../ui/PlayerFrame';
import { useLessonKeys } from '../ui/useLessonKeys';
import { timings } from '../theme';
import { useReducedMotion } from '../ui/useReducedMotion';
import { backlog, chasing, idleSkip } from './catchUp';
import type { RunReport } from './report';
import { ReportButton } from './ReportButton';
import { StepList } from './StepList';
import { joinAt, openingPace } from './opening';
import { ToolTally } from './ToolTally';
import type { Pace } from './pace';
import { scriptFromRun } from './runScript';
import type { RunEvent } from './runEvents';
import { CURRENT_RUN, type RunStream } from './stream';
import { useRun } from './useRun';

/** A run built into the page: its events, and what the title column says about it. */
export interface Recorded {
  events: readonly RunEvent[];
  title: string;
  blurb: string;
  /** What the session was asked to do, shown above the caption. */
  task?: string;
  /** How it went, measured by the lab kit when it was recorded. */
  report: RunReport;
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** One line under the title saying whether the run is still being followed. */
function statusLine(stream: RunStream, shown: number): string {
  if (stream.state === 'connecting') return 'Connecting to the lab kit.';
  if (stream.state === 'lost') return 'The connection to the lab kit was lost. Check that swarm serve is still running in your terminal.';
  if (shown === 0) return 'Connected. Nothing has been recorded in this run yet.';
  return `Connected. ${plural(shown, 'event')} recorded so far. New ones appear here as they happen.`;
}

/**
 * Lab view: the learner's own run, drawn with the same pictures as the
 * lessons. It plays events as they arrive and can be replayed afterwards.
 */
/** What the run is and what its numbers count: words in a lab run, real tokens where a harness reported them. */
function aboutRun(events: readonly RunEvent[]): string {
  if (events.some((e) => e.body.type === 'context_changed' && e.body.measured !== undefined)) {
    return 'Drawn from Claude Code as it works. The context rings show the real tokens Claude Code reports; requests, briefs, results and answers are counted in words.';
  }
  if (events.some((e) => e.body.type === 'harness_started')) return 'Drawn from a Claude Code session. Sizes are counted in words, one token per word.';
  return 'This is your own run, drawn from what your scripts recorded. In the labs, one token is one word.';
}

export function RunPlayer({ name, pace: askedPace, recorded }: { name: string; /** The timing it opens with. Left out, a session still going opens in real time and anything else slowed down. The learner can switch. */ pace?: Pace; /** A run built into the page, played without the lab kit. */ recorded?: Recorded }) {
  const [chosenPace, setPace] = useState(askedPace);
  // When the timing changes, the step to land on in the new timing, so the learner keeps their place.
  const resume = useRef<number | null>(null);
  const live = recorded === undefined;
  const followed = useRun(name, live);
  const stream = useMemo<RunStream>(() => (recorded ? { state: 'live', events: recorded.events, skipped: 0, generation: 0 } : followed), [recorded, followed]);
  // Decided once, when the run's first events arrive, so the timing does not change under the learner when a session ends.
  const opensAt = useRef<Pace | null>(null);
  if (stream.events.length === 0) opensAt.current = null;
  else opensAt.current ??= openingPace(stream.events);
  const pace = chosenPace ?? opensAt.current ?? 'watch';
  const script = useMemo(() => scriptFromRun(stream.events, pace), [stream.events, pace]);
  const playback = useMemo(() => createPlayback({ duration: 0, steps: [] }), []);
  const eventTimes = useMemo(() => script.events.map((e) => e.t), [script]);
  usePlaybackClock(playback);
  // Set when new events arrive; read once by the catch-up check below.
  const grew = useRef(false);
  useLessonKeys(playback);

  // When the run grows, carry on playing if the learner was watching the end of it.
  // If they paused or went back to look at something, leave them where they are.
  const generation = useRef(stream.generation);
  // When the run's first events arrived, by the browser's clock. Null until then, and again after a reconnection.
  const openedAt = useRef<number | null>(null);
  const [joined, setJoined] = useState(false);
  useEffect(() => {
    const state = playback.getState();
    const startedAgain = generation.current !== stream.generation;
    generation.current = stream.generation;
    const following = state.playing || state.time >= state.duration;
    if (startedAgain) state.seek(0);
    state.extend(script);
    const repaced = resume.current !== null;
    if (resume.current !== null) {
      const step = script.steps[Math.min(resume.current, script.steps.length - 1)];
      if (step) state.seek(step.at);
      resume.current = null;
    }
    if (stream.events.length === 0) openedAt.current = null;
    else openedAt.current ??= performance.now();
    if (startedAgain) setJoined(false);
    if (live && (following || startedAgain) && !repaced) {
      const now = playback.getState().time;
      const opening = openedAt.current !== null && performance.now() - openedAt.current < timings.live.opening * 1000;
      const join = opening ? joinAt(stream.events, eventTimes, now) : null;
      // Following a live run, skip a quiet stretch before the new events rather than play through it.
      const skipTo = join ?? (startedAgain ? null : idleSkip(eventTimes, now));
      if (skipTo !== null) playback.getState().seek(skipTo);
      if (join !== null) setJoined(true);
    }
    grew.current = true;
    if ((following || startedAgain) && script.duration > playback.getState().time) playback.getState().play();
  }, [playback, script, stream.events, stream.generation, live, eventTimes]);

  const stepIndex = useStore(playback, (s) => s.stepIndex);
  const choosePace = (next: Pace) => {
    if (next === pace) return;
    resume.current = playback.getState().stepIndex;
    setPace(next);
    // Keep the choice in the address, so a shared link opens the same way.
    const address = new URL(window.location.href);
    address.searchParams.set('pace', next);
    window.history.replaceState(null, '', address);
  };
  const time = useStore(playback, (s) => s.time);
  const playing = useStore(playback, (s) => s.playing);
  const calm = useReducedMotion();

  // Following a live run that has fallen behind, play faster until it catches up. Going back or
  // pausing ends it at once, and it only starts when new events arrive, not when the learner seeks.
  const lastTime = useRef(time);
  const [catchingUp, setCatchingUp] = useState(false);
  useEffect(() => {
    const rewound = time < lastTime.current - 1e-6;
    lastTime.current = time;
    if (rewound) setJoined(false);
    const next = live && chasing({ was: catchingUp, following: playing && !rewound, grew: grew.current, behind: backlog(eventTimes, time) });
    grew.current = false;
    if (next !== catchingUp) setCatchingUp(next);
    playback.getState().setBoost(next ? timings.live.catchUp.rate : 1);
  }, [time, playing, live, eventTimes, catchingUp, playback]);
  const unread = stream.skipped + script.dropped;
  const title = recorded ? recorded.title : name === CURRENT_RUN ? 'Your current run' : `Run: ${name}`;
  const blurb = recorded ? recorded.blurb : aboutRun(stream.events);

  return (
    <PlayerFrame
      script={script}
      playback={playback}
      noun="Event"
      aside={
        <>
          <ToolTally events={script.events} time={time} />
          <StepList steps={script.list} time={time} calm={calm} onSeek={(at) => playback.getState().seek(at)} />
        </>
      }
      heading={
        <>
          <h1>{title}</h1>
          <p>{blurb}</p>
          <PaceToggle pace={pace} onChoose={choosePace} />
          <ReportButton name={name} events={stream.events} recorded={recorded?.report} />
          <p className="run-status" role="status">
            {recorded ? `A recorded session: ${plural(script.events.length, 'event')}.` : statusLine(stream, script.events.length)}
          </p>
          {joined && <p className="run-status">Opened at the newest event. To see it from the beginning, press Restart or choose a step.</p>}
          {catchingUp && <p className="run-status run-catching">Catching up: playing {timings.live.catchUp.rate}× faster to reach the newest event.</p>}
          {unread > 0 && <p className="run-status">{plural(unread, 'line')} in the run file could not be drawn and were left out.</p>}
          <p className="run-status">
            <a href={HOME_ADDRESS}>All lessons and runs</a>
          </p>
        </>
      }
      card={
        script.steps.length === 0 ? (
          <section className="panel caption" aria-live="polite">
            <div className="caption-step">Waiting</div>
            <p className="caption-text">Waiting for the first event. Run your lab script in the terminal and it will appear here.</p>
          </section>
        ) : (
          <CaptionPanel step={script.steps[stepIndex]} index={stepIndex} count={script.steps.length} noun="Event" instant={pace === 'real'} task={recorded?.task} phase={script.phases[stepIndex]} />
        )
      }
    />
  );
}

/**
 * Real time plays the run at the times it was recorded, with briefs and results firing along their
 * lines. Slowed down gives each event its own moment, with packets travelling as in the lessons.
 */
function PaceToggle({ pace, onChoose }: { pace: Pace; onChoose: (pace: Pace) => void }) {
  const options: { pace: Pace; label: string; hint: string }[] = [
    { pace: 'real', label: 'Real time', hint: 'At the speed it was recorded' },
    { pace: 'watch', label: 'Slowed down', hint: 'Each step gets its own moment, drawn as in the lessons' },
  ];
  return (
    <div className="pace-toggle" role="radiogroup" aria-label="Timing">
      {options.map((option) => (
        <button key={option.pace} type="button" className="toggle" role="radio" aria-checked={pace === option.pace} title={option.hint} onClick={() => onChoose(option.pace)}>
          <span className="toggle-box" aria-hidden="true">{pace === option.pace ? '✓' : ''}</span>
          {option.label}
        </button>
      ))}
    </div>
  );
}
