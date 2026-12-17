import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { look, palette, shapes, sizes, timings } from '../theme';
import { agentRadius } from './agentSize';
import type { Vec3 } from './geometry';
import { useSceneTime } from './SceneClock';
import { Glow } from './Glow';
import { CheckIcon, WarningIcon } from './Icons';

import type { AgentStatus } from '../lessons/types';

export type AgentState = AgentStatus;

export { agentRadius };

interface AgentProps {
  position: Vec3;
  state: AgentState;
  orchestrator?: boolean;
  /** 0 to 1: how far the agent has grown in since it was spawned. */
  appear?: number;
  /** 1 = full strength. Lower when the current step is not about this agent. */
  dim?: number;
}

/** Working: arcs turning slowly inside the sphere. */
function Swirl({ radius, opacity }: { radius: number; opacity: number }) {
  const group = useRef<Group>(null);
  const now = useSceneTime();
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = (now(clock.elapsedTime) / timings.swirlPeriod) * Math.PI * 2;
  });
  const a = sizes.agent;
  return (
    <group ref={group}>
      {shapes.agent.swirlTilts.map((tilt, i) => (
        <mesh key={i} rotation={[...tilt]}>
          <torusGeometry args={[radius * a.swirlRadiusFactor, a.swirlTube, shapes.detail.swirlTube, shapes.detail.swirlArc, a.swirlArc]} />
          <meshBasicMaterial color={palette.white} transparent opacity={opacity} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Waiting: a thin outline that grows and fades, again and again. */
function WaitPulse({ radius }: { radius: number }) {
  const mesh = useRef<Mesh>(null);
  const a = sizes.agent;
  const now = useSceneTime();
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const phase = (now(clock.elapsedTime) % timings.waitPulsePeriod) / timings.waitPulsePeriod;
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
  const now = useSceneTime();
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const t = now(clock.elapsedTime);
    const beat = Math.floor(t / timings.errorFlickerPeriod);
    const on = t % timings.errorFlickerPeriod < timings.errorFlickerPeriod * timings.errorFlickerOn;
    (mesh.current.material as MeshBasicMaterial).opacity = on ? 1 : look.opacity.errorDim;
    mesh.current.rotation.set(beat * shapes.agent.errorTurn[0], beat * shapes.agent.errorTurn[1], 0);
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
export function Agent({ position, state, orchestrator = false, appear = 1, dim = 1 }: AgentProps) {
  const radius = agentRadius(orchestrator);
  const a = sizes.agent;
  const idle = state === 'idle';
  const iconAt: Vec3 = [radius * shapes.agent.iconAcross, radius + a.iconLift * shapes.agent.iconUp, 0];

  return (
    <group position={[...position]} scale={Math.max(appear, shapes.layer)}>
      <mesh>
        <sphereGeometry args={[radius * a.coreFactor, a.segments, a.segments]} />
        <Glow colour={palette.agent} strength={idle ? look.glow.idle : look.glow.active} opacity={(idle ? look.opacity.coreIdle : 1) * dim} />
      </mesh>
      {[
        { scale: 1, opacity: idle ? look.opacity.shellIdle : look.opacity.shell },
        { scale: a.haloScale, opacity: idle ? look.opacity.haloIdle : look.opacity.halo },
      ].map(({ scale, opacity }) => (
        <mesh key={scale} scale={scale}>
          <sphereGeometry args={[radius, a.segments, a.segments]} />
          <meshBasicMaterial color={palette.agent} transparent opacity={opacity * dim} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      {state === 'working' && <Swirl radius={radius} opacity={dim} />}
      {state === 'waiting' && <WaitPulse radius={radius} />}
      {state === 'done' && <CheckIcon position={iconAt} opacity={dim} />}
      {state === 'error' && (
        <>
          <ErrorFlicker radius={radius} />
          <WarningIcon position={iconAt} opacity={dim} />
        </>
      )}
    </group>
  );
}
