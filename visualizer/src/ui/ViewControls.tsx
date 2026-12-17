import { EffectsToggle } from './EffectsToggle';
import { useSettings } from './settingsStore';

/** Low-effects toggle, the recentre button, and a note if low-effects was switched on for the learner. */
export function ViewControls({ calm = false }: { calm?: boolean }) {
  const cameraFree = useSettings((s) => s.cameraFree);
  const setCameraFree = useSettings((s) => s.setCameraFree);
  const autoSwitched = useSettings((s) => s.autoSwitched);
  const dismiss = useSettings((s) => s.dismissAutoNotice);
  return (
    <>
      <div className="view-controls">
        <EffectsToggle />
        <button type="button" className="toggle" onClick={() => setCameraFree(false)} disabled={!cameraFree} title="Return to the lesson's own view">
          Recentre view
        </button>
      </div>
      {calm && (
        <p className="auto-note" role="status">
          Reduced motion is on, because your device asks for it. Things fade from place to place instead of moving, and the view stays still.
        </p>
      )}
      {autoSwitched && (
        <p className="auto-note" role="status">
          The picture was running slowly, so low-effects mode was switched on. Everything still works the same. You can switch it off above.{' '}
          <button type="button" className="link-button" onClick={dismiss}>
            OK
          </button>
        </p>
      )}
    </>
  );
}
