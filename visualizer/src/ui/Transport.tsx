import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import { timings } from '../theme';
import type { Playback } from '../timeline/playback';

const clock = (seconds: number) => seconds.toFixed(1);

/**
 * A basic transport bar: play or pause, a scrubber, speed and restart.
 * Milestone 4 replaces this with the full lesson controls (step dots, keyboard).
 */
export function Transport({ playback }: { playback: StoreApi<Playback> }) {
  const { time, playing, speed, duration, toggle, seek, setSpeed, restart } = useStore(playback);
  return (
    <div className="panel transport" role="group" aria-label="Playback controls">
      <button type="button" className="toggle" onClick={toggle}>
        {playing ? 'Pause' : 'Play'}
      </button>
      <button type="button" className="toggle" onClick={restart}>
        Restart
      </button>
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
      <span className="transport-time">
        {clock(time)} / {clock(duration)} s
      </span>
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
    </div>
  );
}
