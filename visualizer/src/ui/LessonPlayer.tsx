import { useMemo, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { LessonScript } from '../lessons/types';
import { createPlayback, questionNow } from '../timeline/playback';
import { usePlaybackClock } from '../timeline/usePlaybackClock';
import { CaptionPanel } from './CaptionPanel';
import { PlayerFrame } from './PlayerFrame';
import { TakeawayCard } from './TakeawayCard';
import { useLessonKeys } from './useLessonKeys';

/** `?t=12.5` starts at that time and `?play=1` starts playing. Handy for checking one moment. */
function startFromAddress(playback: ReturnType<typeof createPlayback>): void {
  const params = new URLSearchParams(window.location.search);
  const t = Number(params.get('t'));
  if (Number.isFinite(t) && t > 0) playback.getState().seek(t);
  if (params.get('play') === '1') playback.getState().play();
}

/** Plays one lesson, and shows its takeaway card when it ends. */
export function LessonPlayer({
  script,
  picker,
  next,
}: {
  script: LessonScript;
  /** A control for choosing another lesson, shown under the title. */
  picker?: ReactNode;
  /** Where the takeaway card's "next" link goes. */
  next?: { title: string; href: string };
}) {
  const playback = useMemo(() => {
    const store = createPlayback(script, { playSteps: true });
    startFromAddress(store);
    return store;
  }, [script]);
  usePlaybackClock(playback);
  useLessonKeys(playback);

  const finished = useStore(playback, (s) => s.time >= script.duration);
  const stepIndex = useStore(playback, (s) => s.stepIndex);
  const { steps } = script;
  const question = useStore(playback, (s) => questionNow(steps, s));
  // While the next step shows what happens, say whether that was the prediction.
  const guessed = useStore(playback, (s) => s.guesses[stepIndex - 1]);
  const before = steps[stepIndex - 1]?.predict;
  const verdict = before && guessed !== undefined ? (guessed === before.answer ? 'As you predicted' : 'Not what you predicted') : undefined;

  return (
    <PlayerFrame
      script={script}
      playback={playback}
      heading={
        <>
          <h1>{script.title}</h1>
          <p>{script.principle}</p>
          {picker}
        </>
      }
      card={
        finished ? (
          <TakeawayCard takeaway={script.takeaway} lab={script.lab} next={next} onReplay={() => playback.getState().play()} />
        ) : (
          <CaptionPanel step={steps[stepIndex]} index={stepIndex} count={steps.length} phase={verdict} question={question} onGuess={(option) => playback.getState().guess(option)} />
        )
      }
    />
  );
}
