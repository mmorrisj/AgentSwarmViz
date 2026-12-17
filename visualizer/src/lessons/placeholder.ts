import type { LessonScript } from './types';

/**
 * A placeholder used to build and check the lesson framework: captions,
 * steps, camera moves, dimming, legend and controls. It is not one of the
 * ten lessons and will be replaced by them.
 */
export const placeholder: LessonScript = {
  id: 'placeholder',
  title: 'Placeholder lesson',
  principle: 'A practice run: one orchestrator, two subagents, six steps.',
  takeaway: 'Each step has one caption. Read it, then watch the scene do what it says.',
  lab: 'No lab yet. Labs arrive in a later milestone.',
  duration: 46,
  layout: {
    agents: [
      { id: 'orchestrator', name: 'orchestrator', position: [0, 0, 0], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'worker-1', position: [-4.5, 0, 1.5], contextBudget: 500 },
      { id: 'w2', name: 'worker-2', position: [4.5, 0, 1.5], contextBudget: 500 },
    ],
  },
  events: [
    // Step 1: one agent
    { t: 0.5, type: 'agent_spawned', agent: 'orchestrator' },
    { t: 2, type: 'agent_status_changed', agent: 'orchestrator', status: 'working' },
    { t: 3.5, type: 'context_changed', agent: 'orchestrator', delta: 300 },
    // Step 2: the brief
    { t: 8, type: 'agent_spawned', agent: 'w1', parent: 'orchestrator' },
    { t: 9.5, type: 'brief_sent', from: 'orchestrator', to: 'w1', tokens: 60, duration: 2.4 },
    { t: 12, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 12, type: 'agent_status_changed', agent: 'orchestrator', status: 'waiting' },
    // Step 3: the subagent works
    { t: 15, type: 'context_changed', agent: 'w1', delta: 180 },
    { t: 16.5, type: 'tool_call', agent: 'w1', tool: 'search', tokens: 60, duration: 1.6 },
    { t: 18.8, type: 'context_changed', agent: 'w1', delta: 120 },
    // Step 4: the summary comes back
    { t: 22, type: 'result_returned', from: 'w1', to: 'orchestrator', tokens: 40, rawTokens: 360, duration: 3 },
    { t: 25.2, type: 'agent_finished', agent: 'w1' },
    { t: 25.6, type: 'agent_status_changed', agent: 'orchestrator', status: 'working' },
    // Step 5: failure and retry
    { t: 28.6, type: 'agent_spawned', agent: 'w2', parent: 'orchestrator' },
    { t: 29.6, type: 'brief_sent', from: 'orchestrator', to: 'w2', tokens: 60, duration: 2 },
    { t: 31.7, type: 'agent_status_changed', agent: 'w2', status: 'working' },
    { t: 32.8, type: 'failure', agent: 'w2', duration: 1.6 },
    { t: 35, type: 'retry', agent: 'w2', attempt: 1, tokens: 60, duration: 2 },
    { t: 37.6, type: 'context_changed', agent: 'w2', delta: 150 },
    { t: 38.6, type: 'result_returned', from: 'w2', to: 'orchestrator', tokens: 30 },
    { t: 40.3, type: 'agent_finished', agent: 'w2' },
    // Step 6: the cost
    { t: 42, type: 'agent_finished', agent: 'orchestrator' },
  ],
  steps: [
    {
      id: 'one-agent',
      at: 0,
      caption: 'This sphere is an agent, and it is working. The ring around it shows how full its context window is.',
      notice: 'The ring fills clockwise from the top.',
      camera: { position: [0, 3.6, 7], target: [0, 0.5, 0] },
    },
    {
      id: 'brief',
      at: 7.5,
      caption: 'The agent starts a subagent and sends it a brief. A brief is a short document that says what to do.',
      notice: 'Watch the document travel along the line to the new agent.',
      highlight: ['orchestrator', 'w1'],
      camera: { position: [-2.2, 5, 9.2], target: [-2.2, 0.5, 0.6] },
    },
    {
      id: 'work',
      at: 14.5,
      caption: 'The subagent does its work. Its own ring fills, and it uses a tool along the way.',
      notice: "Compare the two rings. The first agent's ring is not moving.",
      highlight: ['w1'],
      camera: { position: [-2.8, 4.5, 8.4], target: [-2.6, 0.5, 0.8] },
    },
    {
      id: 'summary',
      at: 21.5,
      caption: 'The subagent sends back a result. It shrinks on the way, because only a short summary is returned.',
      notice: 'See how little the first ring grows when the summary lands.',
      highlight: ['orchestrator', 'w1'],
      camera: { position: [-2.2, 5, 9.2], target: [-2.2, 0.5, 0.6] },
    },
    {
      id: 'retry',
      at: 28,
      caption: 'A second subagent fails, and its result breaks apart. The brief is sent again, and this time the work arrives.',
      notice: 'The small counter shows this is the second try.',
      highlight: ['orchestrator', 'w2'],
      camera: { position: [2.2, 5, 9.2], target: [2.2, 0.5, 0.6] },
    },
    {
      id: 'cost',
      at: 41.5,
      caption: 'Everything is done. The token meter in the corner shows what all of this cost.',
      notice: 'Point at the meter to see how much each agent used.',
      camera: { position: [0, 7.4, 12.8], target: [0, 0.6, 0.5] },
    },
  ],
};
