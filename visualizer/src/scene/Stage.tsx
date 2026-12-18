import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import type { PerspectiveCamera } from 'three';
import { look, palette, sizes } from '../theme';
import type { CameraPose } from '../timeline/camera';
import { startWatch, watchFrame } from '../ui/frameRate';
import { useEffectsSettings, useSettings } from '../ui/settingsStore';
import { useTooltip } from '../ui/tooltipStore';

const toRadians = (deg: number) => (deg * Math.PI) / 180;
const toDegrees = (rad: number) => (rad * 180) / Math.PI;

/** The vertical field of view that keeps the authored width in sight at this window shape. */
export function fovForAspect(aspect: number): number {
  const { fov, referenceAspect } = look.camera;
  if (aspect >= referenceAspect) return fov;
  return toDegrees(2 * Math.atan((Math.tan(toRadians(fov) / 2) * referenceAspect) / aspect));
}

/** How much of the window is covered by panels, in pixels. The scene is framed in what is left. */
export interface Covered {
  left: number;
  top: number;
  bottom: number;
}

const NOTHING_COVERED: Covered = { left: 0, top: 0, bottom: 0 };

/**
 * Frames the authored view in the part of the window that panels do not
 * cover, so a lesson author can aim the camera at a subject and trust that it
 * will not end up behind the legend or the caption.
 */
function FitCameraToWindow({ covered }: { covered: Covered }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  useLayoutEffect(() => {
    const freeWidth = Math.max(width - covered.left, 1);
    const freeHeight = Math.max(height - covered.top - covered.bottom, 1);
    camera.aspect = freeWidth / freeHeight;
    camera.fov = fovForAspect(camera.aspect);
    camera.setViewOffset(freeWidth, freeHeight, -covered.left, -covered.top, width, height);
    camera.updateProjectionMatrix();
  }, [camera, width, height, covered.left, covered.top, covered.bottom]);
  return null;
}

/**
 * Holds the camera on the authored view. Once the learner moves the camera
 * themselves it lets go, until they press Recentre.
 */
function CameraRig({ pose }: { pose: CameraPose }) {
  const free = useSettings((s) => s.cameraFree);
  const invalidate = useThree((s) => s.invalidate);
  // When the picture is only drawn on demand, a new view or a press of Recentre must ask for a frame.
  useEffect(() => invalidate(), [invalidate, free, pose]);
  const controls = useThree((s) => s.controls) as { target: { set: (x: number, y: number, z: number) => void }; update: () => void } | null;
  useFrame(({ camera }) => {
    if (free) return;
    camera.position.set(...pose.position);
    if (controls) {
      controls.target.set(...pose.target);
      controls.update();
    } else {
      camera.lookAt(...pose.target);
    }
  });
  return null;
}

/**
 * Notices when the learner takes hold of the camera: a drag or a scroll on the
 * scene. A plain click or tap does not count, so pointing at things for a
 * tooltip never stops the camera from following the lesson.
 */
function TakeHoldWatch() {
  const canvas = useThree((s) => s.gl.domElement);
  const setCameraFree = useSettings((s) => s.setCameraFree);
  useEffect(() => {
    let from: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => (from = { x: e.clientX, y: e.clientY });
    const up = () => (from = null);
    const move = (e: PointerEvent) => {
      if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > look.camera.dragThreshold) setCameraFree(true);
    };
    const wheel = () => setCameraFree(true);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('pointerup', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('wheel', wheel);
      window.removeEventListener('pointerup', up);
    };
  }, [canvas, setCameraFree]);
  return null;
}

/** Watches the frame rate in full mode and switches to low-effects if the picture stays slow. */
function FrameRateWatch() {
  const watch = useRef(startWatch());
  const switchToLow = useSettings((s) => s.switchToLowAutomatically);
  useFrame((_, delta) => {
    if (document.hidden) return;
    watch.current = watchFrame(watch.current, delta);
    if (watch.current.slow) switchToLow();
  });
  return null;
}

export const DEFAULT_POSE: CameraPose = { position: look.camera.position, target: look.camera.target };

/**
 * The 3D stage: camera, lights, background, and the effects for the current
 * mode. It draws whatever children it is given and knows nothing about lessons.
 */
export function Stage({
  children,
  pose = DEFAULT_POSE,
  covered = NOTHING_COVERED,
  still = false,
}: {
  children: ReactNode;
  /** True while nothing in the scene is moving (a paused lesson). The picture is then drawn only when something changes, which matters a great deal on a machine with no graphics card. */
  still?: boolean;
  /** The authored camera view for this moment. */
  pose?: CameraPose;
  covered?: Covered;
}) {
  const mode = useSettings((s) => s.effectsMode);
  const fx = useEffectsSettings();
  const hideTooltip = useTooltip((s) => s.hide);
  // The controls start from the first view. After that the rig moves them, so that a learner who has
  // taken hold of the camera is not pulled away when the authored view changes.
  const initial = useRef(pose).current;
  const { camera, light, fog, shadow, bloom } = look;

  return (
    // The key rebuilds the canvas when the mode changes, because anti-aliasing can only be chosen at start.
    <Canvas
      key={mode}
      frameloop={still ? 'demand' : 'always'}
      dpr={[1, fx.maxPixelRatio]}
      gl={{ antialias: fx.antialias, powerPreference: 'high-performance' }}
      // `manual` leaves the camera's shape to FitCameraToWindow.
      camera={{ fov: camera.fov, position: [...initial.position], manual: true }}
      onPointerMissed={hideTooltip}
    >
      <FitCameraToWindow covered={covered} />
      <CameraRig pose={pose} />
      <TakeHoldWatch />
      {mode === 'full' && !still && <FrameRateWatch />}
      <color attach="background" args={[palette.background]} />
      {fx.fog && <fog attach="fog" args={[palette.fog, fog.near, fog.far]} />}
      {fx.litMaterials && (
        <>
          <ambientLight intensity={light.ambient} />
          <directionalLight position={[...light.keyPosition]} intensity={light.key} />
          <directionalLight position={[...light.fillPosition]} intensity={light.fill} color={palette.agent} />
        </>
      )}

      {children}

      {fx.shadows && (
        <ContactShadows
          position={[look.camera.target[0], sizes.ground.y, 0]}
          opacity={shadow.opacity}
          blur={shadow.blur}
          scale={shadow.scale}
          far={shadow.far}
          resolution={shadow.resolution}
          frames={1}
        />
      )}

      <OrbitControls
        makeDefault
        target={[...initial.target]}
        enablePan={false}
        minDistance={camera.minDistance}
        maxDistance={camera.maxDistance}
        maxPolarAngle={Math.PI / 2.05}
      />
      {fx.bloom && (
        <EffectComposer>
          <Bloom intensity={bloom.intensity} luminanceThreshold={bloom.threshold} luminanceSmoothing={bloom.smoothing} radius={bloom.radius} mipmapBlur />
        </EffectComposer>
      )}
    </Canvas>
  );
}
