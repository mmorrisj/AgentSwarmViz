import { sizes } from '../theme';

export function agentRadius(orchestrator = false): number {
  return orchestrator ? sizes.agent.orchestratorRadius : sizes.agent.radius;
}
