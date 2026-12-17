import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import type { Step } from '../lessons/types';
import { sizes, timings } from '../theme';
import type { Playback } from '../timeline/playback';

/** Lesson controls: previous, play or pause, next, step dots, speed and restart, with a scrubber above. */
export function Transport({ playback, steps, noun = 'step' }: { playback: StoreApi<Playback>; steps: readonly Step[]; /** What one step is called: a lab run has events. */ noun?: string }) {
  const { time, playing, speed, duration, stepIndex, toggle, seek, setSpeed, restart, nextStep, previousStep } = useStore(playback);
  return (
    <div className="panel transport" role="group" aria-label="Lesson controls">
      <input
        className="scrubber"
        type="range"
        min={0}
        max={duration}
        step={timings.scrubStep}
        value={time}
        onChange={(e) => seek(Number(e.target.value))}
        aria-label="Position in the lesson"
      />
      <div className="transport-row">
        <button type="button" className="toggle" onClick={previousStep} title="Left arrow key">
          Previous
        </button>
        <button type="button" className="toggle toggle-main" onClick={toggle} title="Space bar">
          {playing ? 'Pause' : time >= duration ? 'Play again' : 'Play'}
        </button>
        <button type="button" className="toggle" onClick={nextStep} disabled={stepIndex >= steps.length - 1} title="Right arrow key">
          Next
        </button>
        {steps.length > sizes.live.maxDots ? (
          <span className="dots dots-count">
            {noun} {stepIndex + 1} of {steps.length}
          </span>
        ) : (
        <ol className="dots" aria-label={`${noun}s`}>
          {steps.map((step, i) => (
            <li key={step.id}>
              <button
                type="button"
                className={`dot ${i < stepIndex ? 'dot-past' : i === stepIndex ? 'dot-now' : 'dot-ahead'}`}
                onClick={() => seek(step.at)}
                aria-label={`Go to ${noun} ${i + 1}`}
                aria-current={i === stepIndex ? 'step' : undefined}
                title={`${noun} ${i + 1}`}
              />
            </li>
          ))}
        </ol>
        )}
        <label className="transport-speed">
          Speed
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {timings.speeds.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="toggle" onClick={restart}>
          Restart
        </button>
      </div>
    </div>
  );
}
