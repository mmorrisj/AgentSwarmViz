export function webglAvailable(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

/** Shown instead of a blank page when the browser cannot draw 3D. */
export function NoWebGL() {
  return (
    <div className="message" role="alert">
      <div>
        <strong>This browser cannot show the 3D picture.</strong>
        <p>
          The picture needs a browser feature called WebGL 2, which is switched off or missing here. Try a recent
          version of Firefox, Chrome or Edge. If you are in a remote desktop session, try opening this page in the
          browser on your own computer instead.
        </p>
      </div>
    </div>
  );
}
