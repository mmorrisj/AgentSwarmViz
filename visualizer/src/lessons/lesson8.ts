import type { LessonScript } from './types';
import { view } from './views';

const all = view(0, 1.2, 13.5);
const left = view(-2.4, 0, 10);

/** Lesson 8: failures you can see, failures you cannot, and how each is caught. */
export const lesson8: LessonScript = {
  id: 'failure-and-verification',
  title: 'Lesson 8: Failure and verification',
  principle: 'Subagents fail, sometimes without showing it, so results need to be retried or checked.',
  takeaway: 'Expect subagents to fail: retry the failures you can see, and use a separate check to catch the ones you cannot.',
  lab: 'Lab 8, Break it, then fix it. Go to the folder ~/swarm-labkit/labs/08-failure and follow its README.',
  duration: 88,
  layout: {
    actionLaps: true,
    agents: [
      { id: 'lead', name: 'orchestrator', position: [0, 0, -1.5], orchestrator: true, contextBudget: 1200 },
      { id: 'fetcher', name: 'fetcher', position: [-4.8, 0, 1.2], contextBudget: 600 },
      { id: 'writer', name: 'writer', position: [4.8, 0, 1.2], contextBudget: 600 },
      { id: 'checker', name: 'checker', position: [0, 0, 4.4], contextBudget: 600 },
    ],
  },
  events: [
    { t: 1, type: 'agent_spawned', agent: 'lead' },
    { t: 2, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 3, type: 'context_changed', agent: 'lead', delta: 150 },
    { t: 5, type: 'agent_spawned', agent: 'fetcher', parent: 'lead' },
    { t: 6.5, type: 'brief_sent', from: 'lead', to: 'fetcher', tokens: 50, duration: 2.2 },
    { t: 8.9, type: 'agent_status_changed', agent: 'fetcher', status: 'working' },
    { t: 8.9, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    // A failure you can see
    { t: 12, type: 'tool_call', agent: 'fetcher', tool: 'web', tokens: 80, duration: 1.4 },
    { t: 14, type: 'context_changed', agent: 'fetcher', delta: 100 },
    { t: 16, type: 'failure', agent: 'fetcher', duration: 1.6 },
    // Retry
    { t: 21.5, type: 'retry', agent: 'fetcher', attempt: 1, tokens: 50, duration: 2.2 },
    { t: 25, type: 'context_changed', agent: 'fetcher', delta: 120 },
    { t: 27.5, type: 'result_returned', from: 'fetcher', to: 'lead', tokens: 60, duration: 2.2 },
    { t: 29.9, type: 'agent_finished', agent: 'fetcher' },
    // A failure you cannot see
    { t: 32.2, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 33, type: 'agent_spawned', agent: 'writer', parent: 'lead' },
    { t: 34.5, type: 'brief_sent', from: 'lead', to: 'writer', tokens: 60, duration: 2.2 },
    { t: 36.9, type: 'agent_status_changed', agent: 'writer', status: 'working' },
    { t: 36.9, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 38, type: 'context_changed', agent: 'writer', delta: 180 },
    { t: 40.5, type: 'result_returned', from: 'writer', to: 'lead', tokens: 80, duration: 2.2 },
    { t: 42.9, type: 'agent_finished', agent: 'writer' },
    // A separate check
    { t: 45.2, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 46, type: 'agent_spawned', agent: 'checker', parent: 'lead' },
    { t: 47.5, type: 'brief_sent', from: 'lead', to: 'checker', tokens: 100, duration: 2.2 },
    { t: 49.9, type: 'agent_status_changed', agent: 'checker', status: 'working' },
    { t: 49.9, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 51, type: 'tool_call', agent: 'checker', tool: 'run tests', tokens: 60, duration: 1.4 },
    { t: 54, type: 'result_returned', from: 'checker', to: 'lead', tokens: 30, duration: 2.2 },
    { t: 56.3, type: 'agent_status_changed', agent: 'checker', status: 'idle' },
    // Send it back
    { t: 58.5, type: 'retry', agent: 'writer', attempt: 1, tokens: 80, duration: 2.2 },
    { t: 62, type: 'context_changed', agent: 'writer', delta: 100 },
    { t: 64, type: 'result_returned', from: 'writer', to: 'lead', tokens: 80, duration: 2.2 },
    { t: 66.3, type: 'agent_finished', agent: 'writer' },
    // Check again
    { t: 67.5, type: 'brief_sent', from: 'lead', to: 'checker', tokens: 100, duration: 2.2 },
    { t: 69.8, type: 'agent_status_changed', agent: 'checker', status: 'working' },
    { t: 70.2, type: 'tool_call', agent: 'checker', tool: 'run tests', tokens: 60, duration: 1.4 },
    { t: 72.5, type: 'result_returned', from: 'checker', to: 'lead', tokens: 20, duration: 2.2 },
    { t: 74.8, type: 'agent_finished', agent: 'checker' },
    { t: 77.2, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 78.5, type: 'context_changed', agent: 'lead', delta: 60 },
    { t: 81, type: 'agent_finished', agent: 'lead' },
  ],
  steps: [
    {
      id: 'send',
      at: 0,
      caption: 'The orchestrator hands a job to a subagent. In the lessons so far, almost every subagent has simply done its job.',
      camera: left,
    },
    {
      id: 'fail',
      at: 11,
      caption: 'This time the subagent fails, because a tool it needs stops working. It flashes red, and its result breaks apart before it arrives.',
      notice: 'A result that shatters never reaches the orchestrator.',
      highlight: ['lead', 'fetcher'],
      camera: left,
    },
    {
      id: 'retry',
      at: 20,
      caption: 'The orchestrator sees the failure and asks the same subagent to try again. This is a retry, and the small counter shows how many there have been.',
      notice: 'This kind of failure is the easy kind, because you can see it.',
      highlight: ['lead', 'fetcher'],
      camera: left,
    },
    {
      id: 'hidden',
      at: 32,
      caption: 'A second subagent does its job and reports that it is done. But its result has a mistake in it, and nothing in the picture shows that.',
      notice: 'A check mark means the agent finished. It does not mean the result is right.',
      highlight: ['lead', 'writer'],
      camera: all,
    },
    {
      id: 'check',
      at: 45,
      caption: 'So the orchestrator does not take its word for it. It starts a separate checker, which tests the result and reports a problem.',
      notice: "The checker is a different agent with its own context window, so it does not simply repeat the writer's mistake.",
      highlight: ['lead', 'checker'],
      camera: all,
    },
    {
      id: 'redo',
      at: 57,
      caption: "The orchestrator sends the writer back to work with the checker's report. The writer fixes the mistake and sends a new result.",
      highlight: ['lead', 'writer'],
      camera: all,
    },
    {
      id: 'recheck',
      at: 67,
      caption: 'The checker tests the new result, and this time it passes.',
      highlight: ['lead', 'checker'],
      camera: all,
    },
    {
      id: 'end',
      at: 77,
      caption: 'Retries deal with the failures you can see, and a separate check catches the ones you cannot. Both cost extra tokens, which the meter shows.',
      camera: all,
    },
  ],
};
