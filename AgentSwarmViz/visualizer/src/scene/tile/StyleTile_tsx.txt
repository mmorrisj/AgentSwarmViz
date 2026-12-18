import { palette } from '../../theme';
import { Agent, agentRadius } from '../Agent';
import { Baton } from '../Baton';
import { Conflict } from '../Conflict';
import { ContextRing } from '../ContextRing';
import { FailureShatter } from '../FailureShatter';
import { MemoryDisc, MemoryItem } from '../MemoryDisc';
import { BriefPacket, PeerPacket, ResultPacket } from '../Packet';
import { Summarising } from '../Summarising';
import { PeerArc, Tether } from '../Tether';
import { Tool, ToolOrbit } from '../Tool';
import { tile } from './tileLayout';

/**
 * Draws the style tile. All positions and content come from tileLayout.
 * The introductions' harness stack is not on the tile: it needs its own, taller view.
 */
export function StyleTile() {
  return (
    <>
      {tile.agents.map((a) => (
        <group key={a.id}>
          <Agent position={a.position} state={a.state} orchestrator={a.orchestrator} />
          <ContextRing position={a.position} agentRadius={agentRadius(a.orchestrator)} fill={a.fill} />
        </group>
      ))}
      {tile.tethers.map(({ from, to }) => (
        <Tether key={to.id} from={from.position} to={to.position} fromRadius={agentRadius(true)} toRadius={agentRadius()} />
      ))}

      <BriefPacket position={tile.brief.at} from={tile.brief.from} />
      <ResultPacket position={tile.result.at} from={tile.result.from} />
      <Summarising from={tile.summarising.from} to={tile.summarising.to} />

      <ToolOrbit centre={tile.centre} radius={tile.toolOrbit} />
      <Tool position={tile.tool.at} from={tile.tool.from.position} fromRadius={agentRadius()} />

      <MemoryDisc position={tile.memory} />
      <MemoryItem position={tile.write.at} direction="write" from={tile.write.from} />
      <MemoryItem position={tile.read.at} direction="read" from={tile.read.from} />
      <Conflict position={tile.conflict.at} fromA={tile.conflict.fromA} fromB={tile.conflict.fromB} />

      <FailureShatter position={tile.failure.at} packetColour={palette.result} />
      <BriefPacket position={tile.retry.at} from={tile.retry.from} />

      <PeerArc from={tile.peers.a.position} to={tile.peers.b.position} />
      <PeerPacket position={tile.peers.packetAt} from={tile.peers.packetFrom} />
      <Baton position={tile.baton.position} agentRadius={agentRadius()} />
    </>
  );
}
