import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { look, palette, sizes, timings } from '../theme';
import type { Vec3 } from './geometry';
import { Glow } from './Glow';
import { CheckIcon, WarningIcon } from './Icons';

export type AgentState = 'idle' | 'working' | 'waiting' | 'done' | 'error';

export function agentRadius(orchestrator = false): number {
  return orchestrator ? sizes.agent.orchestratorRadius : sizes.agent.radius;
}

interface AgentProps {
  position: Vec3;
  state: AgentState;
  orchestrator?: boolean;
}

/** Working: arcs turning slowly inside the sphere. */
function Swirl({ radius }: { radius: number }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = (clock.elapsedTime / timings.swirlPeriod) * Math.PI * 2;
  });
  const a = sizes.agent;
  const tilts: Vec3[] = [[Math.PI / 2.6, 0, 0], [Math.PI / 1.7, Math.PI / 2, 0.6]];
  return (
    <group ref={group}>
      {tilts.map((tilt, i) => (
        <mesh key={i} rotation={[...tilt]}>
          <torusGeometry args={[radius * a.swirlRadiusFactor, a.swirlTube, 8, 40, a.swirlArc]} />
          <meshBasicMaterial color={palette.white} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Waiting: a thin outline that grows and fades, again and again. */
function WaitPulse({ radius }: { radius: number }) {
  const mesh = useRef<Mesh>(null);
  const a = sizes.agent;
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const phase = (clock.elapsedTime % timings.waitPulsePeriod) / timings.waitPulsePeriod;
    mesh.current.scale.setScalar(a.waitPulseFrom + (a.outlineScale - a.waitPulseFrom) * phase);
    (mesh.current.material as MeshBasicMaterial).opacity = look.opacity.waitPulse * (1 - phase);
  });
  return (
    <Billboard>
      <mesh ref={mesh}>
        <ringGeometry args={[radius - a.outlineWidth / 2, radius + a.outlineWidth / 2, a.segments]} />
        <meshBasicMaterial color={palette.agent} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </Billboard>
  );
}

/** Error: a jagged red shell that flickers. It dims but never vanishes, so a still image still shows it. */
function ErrorFlicker({ radius }: { radius: number }) {
  const mesh = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const beat = Math.floor(clock.elapsedTime / timings.errorFlickerPeriod);
    const on = clock.elapsedTime % timings.errorFlickerPeriod < timings.errorFlickerPeriod * timings.errorFlickerOn;
    (mesh.current.material as MeshBasicMaterial).opacity = on ? 1 : look.opacity.errorDim;
    mesh.current.rotation.set(beat * 1.3, beat * 2.1, 0);
  });
  return (
    <mesh ref={mesh}>
      <icosahedronGeometry args={[radius * (1 + sizes.agent.errorSpikeDepth), 0]} />
      <meshBasicMaterial color={palette.error} wireframe transparent toneMapped={false} />
    </mesh>
  );
}

/**
 * Agent: a glowing sphere. The orchestrator is larger. State is shown by
 * shape, icon or motion, never by colour alone.
 */
export function Agent({ position, state, orchestrator = false }: AgentProps) {
  const radius = agentRadius(orchestrator);
  const a = sizes.agent;
  const idle = state === 'idle';
  const iconAt: Vec3 = [radius * 0.85, radius + a.iconLift * 0.5, 0];

  return (
    <group position={[...position]}>
      <mesh>
        <sphereGeometry args={[radius * a.coreFactor, a.segments, a.segments]} />
        <Glow colour={palette.agent} strength={idle ? look.glow.idle : look.glow.active} opacity={idle ? look.opacity.coreIdle : 1} />
      </mesh>
      {[
        { scale: 1, opacity: idle ? look.opacity.shellIdle : look.opacity.shell },
        { scale: a.haloScale, opacity: idle ? look.opacity.haloIdle : look.opacity.halo },
      ].map(({ scale, opacity }) => (
        <mesh key={scale} scale={scale}>
          <sphereGeometry args={[radius, a.segments, a.segments]} />
          <meshBasicMaterial color={palette.agent} transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      {state === 'working' && <Swirl radius={radius} />}
      {state === 'waiting' && <WaitPulse radius={radius} />}
      {state === 'done' && <CheckIcon position={iconAt} />}
      {state === 'error' && (
        <>
          <ErrorFlicker radius={radius} />
          <WarningIcon position={iconAt} />
        </>
      )}
    </group>
  );
}
