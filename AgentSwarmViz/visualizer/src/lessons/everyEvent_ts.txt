import type { LessonScript } from './types';

/**
 * Not a lesson. A short script that uses every event type once or more, so
 * tests (and, from M3, the eye) can check each one. Times are chosen so that
 * events do not overlap unless overlap is the thing being shown.
 */
export const everyEvent: LessonScript = {
  id: 'every-event',
  title: 'Every event type',
  principle: 'A test script: every kind of event, one after another.',
  takeaway: 'Every event type has played.',
  duration: 28,
  layout: {
    agents: [
      { id: 'orchestrator', name: 'orchestrator', position: [-2.4, 0, 0], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'worker-1', position: [-6.7, 0, 1.6], contextBudget: 500 },
      { id: 'w2', name: 'worker-2', position: [1.9, 0, 1.6], contextBudget: 500 },
      { id: 'pa', name: 'peer-a', position: [5, 0, -2.6], contextBudget: 500 },
      { id: 'pb', name: 'peer-b', position: [6.8, 0, 1.6], contextBudget: 500 },
    ],
    harnesses: [{ id: 'peers', label: 'a test program', around: ['pa', 'pb'] }],
  },
  events: [
    { t: 0, type: 'agent_spawned', agent: 'orchestrator' },
    { t: 1, type: 'agent_spawned', agent: 'w1', parent: 'orchestrator' },
    { t: 1, type: 'agent_spawned', agent: 'w2', parent: 'orchestrator' },
    { t: 2, type: 'brief_sent', from: 'orchestrator', to: 'w1', tokens: 100 },
    { t: 4, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 4.5, type: 'context_changed', agent: 'w1', delta: 300 },
    { t: 5, type: 'tool_call', agent: 'w1', tool: 'search', tokens: 50 },
    { t: 6.5, type: 'result_returned', from: 'w1', to: 'orchestrator', tokens: 40, rawTokens: 400 },
    { t: 8.5, type: 'agent_finished', agent: 'w1' },
    { t: 9, type: 'brief_sent', from: 'orchestrator', to: 'w2', tokens: 60 },
    { t: 11, type: 'failure', agent: 'w2' },
    { t: 12.5, type: 'retry', agent: 'w2', attempt: 1, tokens: 60 },
    { t: 14.5, type: 'memory_write', agent: 'w2', key: 'notes' },
    { t: 16, type: 'memory_read', agent: 'orchestrator', key: 'notes', tokens: 20 },
    { t: 17.5, type: 'conflict', agents: ['w1', 'w2'], key: 'notes' },
    { t: 19, type: 'agent_spawned', agent: 'pa' },
    { t: 19, type: 'agent_spawned', agent: 'pb' },
    { t: 19.5, type: 'handoff', to: 'pa' },
    { t: 21, type: 'message_sent', from: 'pa', to: 'pb', tokens: 30 },
    { t: 23, type: 'handoff', from: 'pa', to: 'pb' },
    { t: 25, type: 'agent_status_changed', agent: 'orchestrator', status: 'waiting' },
    { t: 26, type: 'agent_finished', agent: 'w2', ok: false },
    { t: 26.2, type: 'harness_started', harness: 'peers' },
    { t: 26.8, type: 'harness_stopped', harness: 'peers' },
  ],
  steps: [
    { id: 'delegate', at: 0, caption: 'The orchestrator starts two workers and sends the first a brief.', highlight: ['orchestrator', 'w1'] },
    { id: 'fail', at: 9, caption: 'The second worker fails, then tries again.', highlight: ['orchestrator', 'w2'] },
    { id: 'memory', at: 14.5, caption: 'Agents write to and read from shared memory. Two writes collide.' },
    { id: 'peers', at: 19, caption: 'Two peers pass a message and hand over the baton.', highlight: ['pa', 'pb'] },
  ],
};
