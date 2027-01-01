import type { LessonScript } from './types';
import { view } from './views';

// As in lesson 1: the agent working alone is on the left, the team is on the right.
const alone = view(-5.8, 0.5, 6.5);
const both = view(0, 1, 13);

/** Lesson 9: the same small job done by one agent and by a team, and what each cost. */
export const lesson9: LessonScript = {
  id: 'cost',
  title: 'Lesson 9: Cost, and when not to',
  principle: 'Every extra agent costs tokens, so a team is only worth it when the job needs one.',
  takeaway: 'Every extra agent costs tokens, so use subagents only when a job is too big, splits cleanly, or needs a separate check.',
  lab: 'Lab 9, Count the cost. Go to the folder ~/swarm-labkit/labs/09-cost and follow its README.',
  duration: 99.5,
  layout: {
    actionLaps: true,
    agents: [
      { id: 'solo', name: 'agent working alone', position: [-5.8, 0, 0.5], contextBudget: 1000 },
      { id: 'lead', name: 'orchestrator', position: [3, 0, -1.2], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'subagent-1', position: [0.6, 0, 2.4], contextBudget: 500 },
      { id: 'w2', name: 'subagent-2', position: [5.4, 0, 2.4], contextBudget: 500 },
    ],
  },
  events: [
    // Alone: 180 tokens
    { t: 1, type: 'agent_spawned', agent: 'solo' },
    { t: 2.5, type: 'agent_status_changed', agent: 'solo', status: 'working' },
    { t: 9, type: 'tool_call', agent: 'solo', tool: 'read file', tokens: 120, duration: 1.4 },
    { t: 12, type: 'context_changed', agent: 'solo', delta: 60 },
    { t: 15, type: 'agent_finished', agent: 'solo' },
    // The team: 760 tokens
    { t: 19, type: 'agent_spawned', agent: 'lead' },
    { t: 20, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 21, type: 'context_changed', agent: 'lead', delta: 120 },
    // First the fix
    { t: 23.5, type: 'agent_spawned', agent: 'w1', parent: 'lead' },
    { t: 28, type: 'brief_sent', from: 'lead', to: 'w1', tokens: 60, duration: 2 },
    { t: 30.2, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 30.2, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 32, type: 'tool_call', agent: 'w1', tool: 'read file', tokens: 120, duration: 1.4 },
    { t: 35, type: 'context_changed', agent: 'w1', delta: 60 },
    { t: 37, type: 'result_returned', from: 'w1', to: 'lead', tokens: 40, duration: 2.2 },
    { t: 39.4, type: 'agent_finished', agent: 'w1' },
    { t: 39.6, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    // Then the check, which depends on the fix
    { t: 41.5, type: 'agent_spawned', agent: 'w2', parent: 'lead' },
    { t: 43.5, type: 'brief_sent', from: 'lead', to: 'w2', tokens: 60, duration: 2 },
    { t: 45.7, type: 'agent_status_changed', agent: 'w2', status: 'working' },
    { t: 45.7, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 47.5, type: 'tool_call', agent: 'w2', tool: 'read file', tokens: 120, duration: 1.4 },
    { t: 50.5, type: 'context_changed', agent: 'w2', delta: 60 },
    { t: 55.5, type: 'result_returned', from: 'w2', to: 'lead', tokens: 40, duration: 2.2 },
    { t: 57.9, type: 'agent_finished', agent: 'w2' },
    { t: 58.1, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 60, type: 'context_changed', agent: 'lead', delta: 80 },
    { t: 66, type: 'agent_finished', agent: 'lead' },
  ],
  steps: [
    {
      id: 'small',
      at: 0,
      caption: 'Here is a small job: fix one spelling mistake in one file. A single agent starts on it.',
      camera: alone,
    },
    {
      id: 'solo',
      at: 8,
      caption: 'It reads the file, makes the fix, and is done. The meter shows what that cost: 180 tokens.',
      camera: alone,
    },
    {
      id: 'team',
      at: 18,
      caption: 'Now the same small job is given to a team. The orchestrator plans the work and starts a subagent to make the fix.',
      highlight: ['lead', 'w1'],
      camera: both,
    },
    {
      id: 'fix',
      at: 27,
      caption: 'The subagent starts with an empty context window, so it has to read the file for itself. It makes the fix and reports back.',
      notice: 'Watch the meter climb. The brief, the reading and the result all cost tokens.',
      predict: {
        question: 'Next, a second subagent will check the fix. What do you think it has to do first?',
        options: ['Read the same file again', 'Nothing: it can see what the first one read', 'Ask the first subagent for the file'],
        answer: 0,
      },
      highlight: ['lead', 'w1'],
      camera: both,
    },
    {
      id: 'check',
      at: 41,
      caption: 'Only now can a second subagent check the fix, because there was nothing to check before. It starts empty too, so it reads the same file again.',
      notice: 'The check depends on the fix, so the two cannot run at the same time.',
      highlight: ['lead', 'w1', 'w2'],
      camera: both,
    },
    {
      id: 'gather',
      at: 55,
      caption: "The check passes. The spelling mistake is fixed, and the result is the same as the single agent's.",
      highlight: ['lead', 'w1', 'w2'],
      camera: both,
    },
    {
      id: 'compare',
      at: 65,
      caption: 'Same job, same result. One agent used 180 tokens, and the team used 760 tokens, which is more than four times as much.',
      notice: 'The meter shows 940 because it counts both: 180 and 760. Point at it to see what each agent used.',
      camera: both,
    },
    {
      id: 'rule',
      at: 79.5,
      caption: 'Use subagents when a job is too big for one context window, splits into separate parts, or needs an independent check. For a small job, one agent is cheaper and simpler.',
      notice: 'The meter counts each token once. A real agent reads its whole context window again on every lap of its loop, so long jobs cost more still.',
      camera: both,
    },
  ],
};
