import type { LessonScript } from './types';
import { view } from './views';

// Position carries meaning: the thin brief goes left, the full brief goes right.
const lead = view(0, -1, 7.5);
const left = view(-2.1, 0.5, 10);
/** Both subagents, so the first one is not half hidden behind the legend. */
const pair = view(0, 0.5, 10.5);
const all = view(0, 0.5, 12.5);

/** Lesson 2: a subagent knows only what its brief says. */
export const lesson2: LessonScript = {
  id: 'the-brief',
  title: 'Lesson 2: The brief',
  principle: 'A subagent knows only what its brief tells it.',
  takeaway: 'A subagent knows only what its brief tells it, so say the goal, give the background, and say what to send back.',
  lab: 'Lab 2, Write the brief. Go to the folder ~/swarm-labkit/labs/02-brief and follow its README.',
  duration: 88,
  layout: {
    actionLaps: true,
    agents: [
      { id: 'lead', name: 'orchestrator', position: [0, 0, -1], orchestrator: true, contextBudget: 1000 },
      { id: 'guesser', name: 'subagent-1', position: [-4.2, 0, 2], contextBudget: 500 },
      { id: 'informed', name: 'subagent-2', position: [4.2, 0, 2], contextBudget: 500 },
    ],
  },
  events: [
    { t: 1, type: 'agent_spawned', agent: 'lead' },
    { t: 2.2, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 4, type: 'context_changed', agent: 'lead', delta: 500 },
    // The thin brief
    { t: 11, type: 'agent_spawned', agent: 'guesser', parent: 'lead' },
    { t: 13.5, type: 'brief_sent', from: 'lead', to: 'guesser', tokens: 10, duration: 3 },
    { t: 16.7, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 20.5, type: 'agent_status_changed', agent: 'guesser', status: 'working' },
    { t: 31.5, type: 'context_changed', agent: 'guesser', delta: 150 },
    { t: 34.5, type: 'context_changed', agent: 'guesser', delta: 150 },
    { t: 37.5, type: 'context_changed', agent: 'guesser', delta: 130 },
    { t: 42.5, type: 'result_returned', from: 'guesser', to: 'lead', tokens: 320, duration: 3 },
    { t: 46, type: 'agent_finished', agent: 'guesser', ok: false },
    { t: 46.5, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    // The full brief
    { t: 55.5, type: 'agent_spawned', agent: 'informed', parent: 'lead' },
    { t: 57.5, type: 'brief_sent', from: 'lead', to: 'informed', tokens: 120, duration: 3 },
    { t: 60.7, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 60.7, type: 'agent_status_changed', agent: 'informed', status: 'working' },
    { t: 68, type: 'context_changed', agent: 'informed', delta: 60 },
    { t: 71.5, type: 'result_returned', from: 'informed', to: 'lead', tokens: 40, duration: 3 },
    { t: 74.7, type: 'agent_finished', agent: 'informed' },
    { t: 75, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 81, type: 'agent_finished', agent: 'lead' },
  ],
  steps: [
    {
      id: 'knows',
      at: 0,
      caption: 'The orchestrator has been working on a job for a while. Its context window is half full of what it has learned.',
      camera: lead,
    },
    {
      id: 'thin',
      at: 10,
      caption: 'It starts a subagent and sends it a brief: the written instructions for the job. This brief is a single short line.',
      highlight: ['lead', 'guesser'],
      camera: left,
    },
    {
      id: 'blank',
      at: 19.5,
      caption: "The subagent's ring has hardly moved. The brief is all it knows, because it cannot see inside the orchestrator's context window.",
      notice: 'Compare the two rings: one half full, one almost empty.',
      predict: {
        question: 'It has one short line to work from. What do you think the subagent will do?',
        options: ['Ask the orchestrator for more', 'Send back a quick, short answer', 'Guess, and work for a long time'],
        answer: 2,
      },
      highlight: ['lead', 'guesser'],
      camera: left,
    },
    {
      id: 'guessing',
      at: 30,
      caption: 'With so little to go on, the subagent has to guess. It works for a long time and nearly fills its context window.',
      highlight: ['guesser'],
      camera: left,
    },
    {
      id: 'poor',
      at: 41,
      caption: "It sends back a long result that misses the point. The orchestrator's ring jumps, and the job is still not done.",
      notice: 'The block is large because the result is long. The warning sign means the subagent got it wrong.',
      highlight: ['lead', 'guesser'],
      camera: left,
    },
    {
      id: 'full',
      at: 54,
      caption: 'The orchestrator tries again with a fuller brief. It gives the goal, what is already known, and what to send back.',
      notice: "Watch the new subagent's ring when the brief lands. It starts with much more.",
      highlight: ['lead', 'informed'],
      camera: pair,
    },
    {
      id: 'good',
      at: 66,
      caption: 'This subagent knows what it needs. It does a little work and sends back a short result that is right.',
      highlight: ['lead', 'informed'],
      camera: pair,
    },
    {
      id: 'compare',
      at: 78,
      caption: 'Both subagents were the same kind of agent. The only difference between them was the brief.',
      notice: 'Left: a one-line brief. Right: a full brief.',
      camera: all,
    },
  ],
};
