import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { useLayoutEffect, type ReactNode } from 'react';
import type { PerspectiveCamera } from 'three';
import { look, palette, sizes } from '../theme';
import { useEffectsSettings, useSettings } from '../ui/settingsStore';

const toRadians = (deg: number) => (deg * Math.PI) / 180;
const toDegrees = (rad: number) => (rad * 180) / Math.PI;

/** The vertical field of view that keeps the authored width in sight at this window shape. */
export function fovForAspect(aspect: number): number {
  const { fov, referenceAspect } = look.camera;
  if (aspect >= referenceAspect) return fov;
  return toDegrees(2 * Math.atan((Math.tan(toRadians(fov) / 2) * referenceAspect) / aspect));
}

function FitCameraToWindow() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const aspect = useThree((s) => s.size.width / s.size.height);
  useLayoutEffect(() => {
    camera.fov = fovForAspect(aspect);
    camera.updateProjectionMatrix();
  }, [camera, aspect]);
  return null;
}

/**
 * The 3D stage: camera, lights, background, and the effects for the current
 * mode. It draws whatever children it is given and knows nothing about lessons.
 */
export function Stage({ children }: { children: ReactNode }) {
  const mode = useSettings((s) => s.effectsMode);
  const fx = useEffectsSettings();
  const { camera, light, fog, shadow, bloom } = look;

  return (
    // The key rebuilds the canvas when the mode changes, because anti-aliasing can only be chosen at start.
    <Canvas
      key={mode}
      dpr={[1, fx.maxPixelRatio]}
      gl={{ antialias: fx.antialias, powerPreference: 'high-performance' }}
      camera={{ fov: camera.fov, position: [...camera.position] }}
    >
      <FitCameraToWindow />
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
        target={[...camera.target]}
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
