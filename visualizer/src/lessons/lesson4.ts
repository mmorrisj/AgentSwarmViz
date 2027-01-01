import type { LessonScript } from './types';
import { view } from './views';

const one = view(0, -1.5, 7.5);
const all = view(0, 0.9, 13);

const WORKERS = ['w1', 'w2', 'w3', 'w4'] as const;

/** Lesson 4: hand out independent parts at once, then gather the results. */
export const lesson4: LessonScript = {
  id: 'fan-out-fan-in',
  title: 'Lesson 4: Fan-out and fan-in',
  principle: 'Parts of a job that do not depend on each other can be handed out at once and gathered back in.',
  takeaway: 'Fan out the parts of a job that do not depend on each other, then fan the results back in to one agent that combines them.',
  lab: 'Lab 4, Serial versus parallel. Go to the folder ~/swarm-labkit/labs/04-parallel and follow its README.',
  duration: 74,
  layout: {
    actionLaps: true,
    agents: [
      { id: 'lead', name: 'orchestrator', position: [0, 0, -1.5], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'checker-1', position: [-5.4, 0, 1.2], contextBudget: 500 },
      { id: 'w2', name: 'checker-2', position: [-1.9, 0, 3.2], contextBudget: 500 },
      { id: 'w3', name: 'checker-3', position: [1.9, 0, 3.2], contextBudget: 500 },
      { id: 'w4', name: 'checker-4', position: [5.4, 0, 1.2], contextBudget: 500 },
    ],
  },
  events: [
    { t: 1, type: 'agent_spawned', agent: 'lead' },
    { t: 2.2, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 4, type: 'context_changed', agent: 'lead', delta: 200 },
    // Fan-out: four briefs leave at the same moment.
    ...WORKERS.map((agent, i) => ({ t: 10 + i * 0.4, type: 'agent_spawned', agent, parent: 'lead' }) as const),
    ...WORKERS.map((to) => ({ t: 14, type: 'brief_sent', from: 'lead', to, tokens: 40, duration: 2.6 }) as const),
    ...WORKERS.map((agent) => ({ t: 16.8, type: 'agent_status_changed', agent, status: 'working' }) as const),
    { t: 16.8, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    // All four work at once.
    { t: 22, type: 'context_changed', agent: 'w1', delta: 200 },
    { t: 23, type: 'context_changed', agent: 'w2', delta: 200 },
    { t: 24, type: 'context_changed', agent: 'w3', delta: 180 },
    { t: 25, type: 'context_changed', agent: 'w4', delta: 220 },
    // Fan-in: results arrive as each subagent finishes.
    { t: 32, type: 'result_returned', from: 'w3', to: 'lead', tokens: 40, duration: 2.4 },
    { t: 34.6, type: 'agent_finished', agent: 'w3' },
    { t: 35.5, type: 'result_returned', from: 'w1', to: 'lead', tokens: 40, duration: 2.4 },
    { t: 38.1, type: 'agent_finished', agent: 'w1' },
    { t: 39, type: 'result_returned', from: 'w4', to: 'lead', tokens: 40, duration: 2.4 },
    { t: 41.6, type: 'agent_finished', agent: 'w4' },
    // The slowest one.
    { t: 44, type: 'context_changed', agent: 'w2', delta: 80 },
    { t: 48, type: 'result_returned', from: 'w2', to: 'lead', tokens: 50, duration: 2.4 },
    { t: 50.6, type: 'agent_finished', agent: 'w2' },
    // Combine.
    { t: 53, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 54.5, type: 'context_changed', agent: 'lead', delta: 120 },
    { t: 58.5, type: 'agent_finished', agent: 'lead' },
  ],
  steps: [
    {
      id: 'job',
      at: 0,
      caption: 'The orchestrator has a job with four parts: check four separate files. No part needs anything from another part.',
      camera: one,
    },
    {
      id: 'fan-out',
      at: 9,
      caption: 'So it starts four subagents and sends all four briefs at the same moment. Handing work out to many at once is called fan-out.',
      notice: 'Four documents leave together, one on each line.',
      camera: all,
    },
    {
      id: 'parallel',
      at: 21,
      caption: 'All four subagents work at the same time, each in its own context window. The orchestrator waits.',
      notice: 'Four parts are being done at once, instead of one after another.',
      highlight: ['w1', 'w2', 'w3', 'w4'],
      camera: all,
    },
    {
      id: 'fan-in',
      at: 31,
      caption: 'Results come back as each subagent finishes, not in any set order. Gathering them in one place is called fan-in.',
      predict: {
        question: 'Three results are in. What do you think the orchestrator will do now?',
        options: ['Wait for the last one', 'Carry on with three results', 'Give the last file to another subagent'],
        answer: 0,
      },
      camera: all,
    },
    {
      id: 'slowest',
      at: 43,
      caption: 'One subagent had a longer file and is still working, so the orchestrator has to keep waiting. The whole job is only as fast as its slowest part.',
      highlight: ['lead', 'w2'],
      camera: all,
    },
    {
      id: 'combine',
      at: 52.5,
      caption: 'With all four results in, the orchestrator combines them into one answer.',
      highlight: ['lead'],
      camera: all,
    },
    {
      id: 'caveat',
      at: 61.5,
      caption: 'Fan-out works because these parts did not depend on each other. It saves time, not tokens: every subagent still has to be paid for.',
      notice: 'Point at the meter to see what each of the five agents used.',
      camera: all,
    },
  ],
};
