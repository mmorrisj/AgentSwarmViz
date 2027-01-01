import type { LessonScript } from './types';
import { view } from './views';

const close = view(0, 0, 7.5);
const pair = view(1.9, 1, 9.5);

/** Lesson 0: the visual vocabulary every later lesson relies on. */
export const lesson0: LessonScript = {
  id: 'reading-the-picture',
  title: 'Lesson 0: Reading the picture',
  principle: 'Every shape and movement in these lessons has one fixed meaning.',
  takeaway: 'Spheres are agents, rings are their context windows, and the packets on the lines are briefs going out and results coming back.',
  duration: 81.5,
  layout: {
    agents: [
      { id: 'lead', name: 'main agent', position: [0, 0, 0], orchestrator: true, contextBudget: 1000 },
      { id: 'helper', name: 'subagent', position: [3.8, 0, 2], contextBudget: 500 },
    ],
  },
  events: [
    { t: 1, type: 'agent_spawned', agent: 'lead' },
    { t: 10.5, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 20, type: 'context_changed', agent: 'lead', delta: 200 },
    { t: 24, type: 'context_changed', agent: 'lead', delta: 250 },
    { t: 35.5, type: 'agent_spawned', agent: 'helper', parent: 'lead' },
    { t: 39, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 50, type: 'brief_sent', from: 'lead', to: 'helper', tokens: 60, duration: 3 },
    { t: 53.2, type: 'agent_status_changed', agent: 'helper', status: 'working' },
    { t: 55, type: 'context_changed', agent: 'helper', delta: 150 },
    { t: 60.5, type: 'result_returned', from: 'helper', to: 'lead', tokens: 50, duration: 3 },
    { t: 64, type: 'agent_finished', agent: 'helper' },
    { t: 64.5, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 70.5, type: 'context_changed', agent: 'lead', delta: 100 },
    { t: 74, type: 'agent_finished', agent: 'lead' },
  ],
  steps: [
    {
      id: 'agent',
      at: 0,
      caption: 'Each sphere is an agent: a program that can read, decide and act on its own. This one is idle, so it is dim and still.',
      camera: close,
    },
    {
      id: 'working',
      at: 9,
      caption: 'Now the agent is working. A slow swirl inside a sphere always means working.',
      camera: close,
    },
    {
      id: 'context',
      at: 18,
      caption: "The ring is the agent's context window: everything it can keep in mind at once. It fills clockwise as the agent reads and writes.",
      notice: 'The small mark means "nearly full". Size is in tokens: a token is a piece of text, usually a little shorter than a word.',
      camera: close,
    },
    {
      id: 'delegation',
      at: 34,
      caption: 'The agent starts a helper, called a subagent, and a line joins them. The agent that hands out the work is called the orchestrator, and it is drawn larger.',
      notice: 'The orchestrator gets a thin outline that pulses. That means it is waiting.',
      predict: {
        question: 'Next, the subagent gets written instructions. What do you think will happen to its ring?',
        options: ['It stays empty', 'It starts to fill', 'It fills up at once'],
        answer: 1,
      },
      camera: pair,
    },
    {
      id: 'brief',
      at: 48,
      caption: 'The orchestrator sends a brief along the line. A brief is a short document that tells the subagent what to do.',
      notice: "The subagent's ring starts to fill when the brief arrives.",
      highlight: ['lead', 'helper'],
      camera: pair,
    },
    {
      id: 'result',
      at: 59,
      caption: 'The subagent sends its result back along the line. The check mark means the subagent is done.',
      notice: 'A bigger block would mean a longer result.',
      highlight: ['lead', 'helper'],
      camera: pair,
    },
    {
      id: 'cost',
      at: 69,
      caption: 'The meter in the corner counts every token that every agent has used. Tokens are what you pay for, so that total is the cost of the work.',
      notice: "Point at the meter to see each agent's share.",
      camera: pair,
    },
  ],
};
