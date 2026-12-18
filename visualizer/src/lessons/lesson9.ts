import type { LessonScript } from './types';
import { view } from './views';

// As in lesson 1: the agent working alone is on the left, the team is on the right.
const alone = view(-5.8, 0.5, 6.5);
const team = view(3, 0.9, 10.5);
const both = view(0, 1, 13);

/** Lesson 9: the same small job done by one agent and by a team, and what each cost. */
export const lesson9: LessonScript = {
  id: 'cost',
  title: 'Lesson 9: Cost, and when not to',
  principle: 'Every extra agent costs tokens, so a team is only worth it when the job needs one.',
  takeaway: 'Every extra agent costs tokens, so use subagents only when a job is too big, splits cleanly, or needs a separate check.',
  lab: 'Lab 9, Count the cost. Go to the folder ~/swarm-labkit/labs/09-cost and follow its README. Then do the capstone in ~/swarm-labkit/labs/capstone.',
  duration: 74,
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
    { t: 23, type: 'agent_spawned', agent: 'w1', parent: 'lead' },
    { t: 23.6, type: 'agent_spawned', agent: 'w2', parent: 'lead' },
    { t: 28, type: 'brief_sent', from: 'lead', to: 'w1', tokens: 60, duration: 2 },
    { t: 29, type: 'brief_sent', from: 'lead', to: 'w2', tokens: 60, duration: 2 },
    { t: 30.2, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 31.2, type: 'agent_status_changed', agent: 'w2', status: 'working' },
    { t: 31.2, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 32.5, type: 'tool_call', agent: 'w1', tool: 'read file', tokens: 120, duration: 1.4 },
    { t: 34, type: 'tool_call', agent: 'w2', tool: 'read file', tokens: 120, duration: 1.4 },
    { t: 36, type: 'context_changed', agent: 'w1', delta: 60 },
    { t: 37, type: 'context_changed', agent: 'w2', delta: 60 },
    { t: 41, type: 'result_returned', from: 'w1', to: 'lead', tokens: 40, duration: 2.2 },
    { t: 43.4, type: 'agent_finished', agent: 'w1' },
    { t: 44, type: 'result_returned', from: 'w2', to: 'lead', tokens: 40, duration: 2.2 },
    { t: 46.4, type: 'agent_finished', agent: 'w2' },
    { t: 46.6, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 55, type: 'context_changed', agent: 'lead', delta: 80 },
    { t: 58, type: 'agent_finished', agent: 'lead' },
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
      caption: 'Now the same small job is given to a team. The orchestrator plans the work and starts two subagents, one to make the fix and one to check it.',
      highlight: ['lead', 'w1', 'w2'],
      camera: team,
    },
    {
      id: 'overhead',
      at: 27,
      caption: 'Each subagent starts with an empty context window, so each one has to read the file for itself. The briefs and the reading all cost tokens.',
      notice: 'Watch the meter climb while the same file is read twice more.',
      highlight: ['lead', 'w1', 'w2'],
      camera: team,
    },
    {
      id: 'gather',
      at: 40,
      caption: "The results come back to the orchestrator. The spelling mistake is fixed, and the result is the same as the single agent's.",
      highlight: ['lead', 'w1', 'w2'],
      camera: team,
    },
    {
      id: 'compare',
      at: 54,
      caption: 'Same job, same result. One agent used 180 tokens, and the team used 760 tokens, which is more than four times as much.',
      notice: 'The meter shows 940 because it counts both: 180 and 760. Point at it to see what each agent used.',
      camera: both,
    },
    {
      id: 'rule',
      at: 64,
      caption: 'Use subagents when a job is too big for one context window, splits into separate parts, or needs an independent check. For a small job, one agent is cheaper and simpler.',
      camera: both,
    },
  ],
};
