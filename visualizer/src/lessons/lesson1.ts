import type { LessonScript } from './types';
import { view } from './views';

// Position carries meaning: the agent working alone is on the left, the team is on the right.
const alone = view(-5.8, 0.5, 6.5);
const both = view(0.3, 1, 13.5);

/** Lesson 1: the same job done alone and with subagents. */
export const lesson1: LessonScript = {
  id: 'why-subagents',
  title: 'Lesson 1: Why subagents',
  principle: 'Subagents split a big job so that no single context window has to hold all of it.',
  takeaway: 'Subagents split a big job so that no single context window has to hold all of it.',
  lab: 'Lab 1, Overflow. Go to the folder ~/swarm-labkit/labs/01-overflow and follow its README.',
  duration: 88.5,
  layout: {
    actionLaps: true,
    agents: [
      { id: 'solo', name: 'agent working alone', position: [-5.8, 0, 0.5], contextBudget: 1000 },
      { id: 'lead', name: 'orchestrator', position: [3, 0, -1.2], orchestrator: true, contextBudget: 1000 },
      { id: 'r1', name: 'reader-1', position: [-0.4, 0, 2.2], contextBudget: 600 },
      { id: 'r2', name: 'reader-2', position: [3, 0, 4], contextBudget: 600 },
      { id: 'r3', name: 'reader-3', position: [6.4, 0, 2.2], contextBudget: 600 },
    ],
  },
  events: [
    // Alone
    { t: 1, type: 'agent_spawned', agent: 'solo' },
    { t: 3, type: 'agent_status_changed', agent: 'solo', status: 'working' },
    { t: 10, type: 'context_changed', agent: 'solo', delta: 400 },
    { t: 14, type: 'context_changed', agent: 'solo', delta: 420 },
    { t: 21, type: 'context_changed', agent: 'solo', delta: 400 },
    { t: 25, type: 'agent_finished', agent: 'solo', ok: false },
    // With subagents
    { t: 33.5, type: 'agent_spawned', agent: 'lead' },
    { t: 34.5, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 35, type: 'context_changed', agent: 'lead', delta: 80 },
    { t: 37, type: 'agent_spawned', agent: 'r1', parent: 'lead' },
    { t: 39.5, type: 'agent_spawned', agent: 'r2', parent: 'lead' },
    { t: 42, type: 'agent_spawned', agent: 'r3', parent: 'lead' },
    { t: 46, type: 'brief_sent', from: 'lead', to: 'r1', tokens: 40, duration: 2 },
    { t: 47.2, type: 'brief_sent', from: 'lead', to: 'r2', tokens: 40, duration: 2 },
    { t: 48.4, type: 'brief_sent', from: 'lead', to: 'r3', tokens: 40, duration: 2 },
    { t: 48.2, type: 'agent_status_changed', agent: 'r1', status: 'working' },
    { t: 49.4, type: 'agent_status_changed', agent: 'r2', status: 'working' },
    { t: 50.6, type: 'agent_status_changed', agent: 'r3', status: 'working' },
    { t: 50.6, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 54, type: 'context_changed', agent: 'r1', delta: 400 },
    { t: 55.5, type: 'context_changed', agent: 'r2', delta: 420 },
    { t: 57, type: 'context_changed', agent: 'r3', delta: 400 },
    { t: 64, type: 'result_returned', from: 'r1', to: 'lead', tokens: 40, duration: 2.2 },
    { t: 66.4, type: 'agent_finished', agent: 'r1' },
    { t: 67, type: 'result_returned', from: 'r2', to: 'lead', tokens: 40, duration: 2.2 },
    { t: 69.4, type: 'agent_finished', agent: 'r2' },
    { t: 70, type: 'result_returned', from: 'r3', to: 'lead', tokens: 40, duration: 2.2 },
    { t: 72.4, type: 'agent_finished', agent: 'r3' },
    { t: 72.8, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 77.5, type: 'context_changed', agent: 'lead', delta: 60 },
    { t: 81, type: 'agent_finished', agent: 'lead' },
  ],
  steps: [
    {
      id: 'alone',
      at: 0,
      caption: 'One agent is given a big job: read three long reports and compare them. It starts work on its own.',
      camera: alone,
    },
    {
      id: 'filling',
      at: 8.5,
      caption: 'Everything the agent reads stays in its context window. After two reports the ring is nearly full.',
      notice: 'The ring has passed the small mark, so it turns amber. That means nearly full.',
      predict: {
        question: 'One long report is still to come. What do you think will happen?',
        options: ['It fits, and the agent finishes the job', 'The ring overflows, and the job goes wrong', 'The agent stops and asks for help'],
        answer: 1,
      },
      camera: alone,
    },
    {
      id: 'overflow',
      at: 19.5,
      caption: 'The third report does not fit, and the ring overflows. The agent loses track of what it read first and gets the job wrong.',
      notice: 'The warning sign and the jagged flicker mean an agent has gone wrong.',
      camera: alone,
    },
    {
      id: 'team',
      at: 32,
      caption: 'Now the same job with help. An orchestrator starts three subagents, one for each report.',
      notice: 'Many programs also try compaction: when a ring is nearly full, they sum up the conversation to make space. But details are lost.',
      noticeLabel: 'Good to know',
      highlight: ['lead', 'r1', 'r2', 'r3'],
      camera: both,
    },
    {
      id: 'briefs',
      at: 45,
      caption: 'The orchestrator sends each subagent a brief that says which report to read. Then it waits.',
      highlight: ['lead', 'r1', 'r2', 'r3'],
      camera: both,
    },
    {
      id: 'reading',
      at: 53,
      caption: 'Each subagent reads one report in its own context window. Their rings fill, but none overflows.',
      notice: "The orchestrator's ring is not moving. The reports never reach it.",
      highlight: ['r1', 'r2', 'r3'],
      camera: both,
    },
    {
      id: 'results',
      at: 63,
      caption: "Each subagent sends back a short result. The orchestrator's ring grows only a little each time.",
      highlight: ['lead', 'r1', 'r2', 'r3'],
      camera: both,
    },
    {
      id: 'compare',
      at: 76,
      caption: 'The same job, two outcomes. Alone, the context window overflowed; with subagents, the orchestrator finishes with room to spare.',
      notice: 'The team used 1,600 tokens and the agent alone used 1,220. Splitting a job is not free.',
      highlight: ['solo', 'lead'],
      camera: both,
    },
  ],
};
