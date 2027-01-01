import type { LessonScript } from './types';
import { view } from './views';

// Position carries meaning: the pipeline is the row at the back, the orchestrator's team is at the front.
const back = view(0, -4.5, 10.5);
const front = view(0, 3.5, 10.5);
const all = view(0, 0.3, 16);

const TEAM = ['lead', 'w1', 'w2'];
// Before the orchestrator has decided it needs a second subagent, that subagent does not exist.
const FIRST = ['lead', 'w1'];

/** Lesson 5: a fixed line of stages compared with one agent in charge. */
export const lesson5: LessonScript = {
  id: 'pipeline-vs-orchestrator',
  title: 'Lesson 5: Pipeline or orchestrator',
  principle: 'A pipeline follows fixed steps, while an orchestrator decides the next step as it goes.',
  takeaway: 'Use a pipeline when the steps are known in advance, and an orchestrator when the next step depends on what is found.',
  lab: 'Lab 5, Rewire the shape. Go to the folder ~/swarm-labkit/labs/05-shape and follow its README.',
  duration: 87.5,
  layout: {
    actionLaps: true,
    agents: [
      { id: 's1', name: 'stage 1: draft', position: [-4, 0, -4.5], contextBudget: 800 },
      { id: 's2', name: 'stage 2: check', position: [0, 0, -4.5], contextBudget: 800 },
      { id: 's3', name: 'stage 3: tidy', position: [4, 0, -4.5], contextBudget: 800 },
      { id: 'lead', name: 'orchestrator', position: [0, 0, 2.2], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'subagent-1', position: [-4, 0, 4.8], contextBudget: 500 },
      { id: 'w2', name: 'subagent-2', position: [4, 0, 4.8], contextBudget: 500 },
    ],
  },
  events: [
    // The pipeline
    { t: 1, type: 'agent_spawned', agent: 's1' },
    { t: 1.8, type: 'agent_spawned', agent: 's2' },
    { t: 2.6, type: 'agent_spawned', agent: 's3' },
    { t: 10, type: 'agent_status_changed', agent: 's1', status: 'working' },
    { t: 11.5, type: 'context_changed', agent: 's1', delta: 250 },
    { t: 14.5, type: 'result_returned', from: 's1', to: 's2', tokens: 120, duration: 2.6 },
    { t: 17.3, type: 'agent_finished', agent: 's1' },
    { t: 17.5, type: 'agent_status_changed', agent: 's2', status: 'working' },
    { t: 23.5, type: 'context_changed', agent: 's2', delta: 150 },
    { t: 26.5, type: 'result_returned', from: 's2', to: 's3', tokens: 120, duration: 2.6 },
    { t: 29.3, type: 'agent_finished', agent: 's2' },
    { t: 29.5, type: 'agent_status_changed', agent: 's3', status: 'working' },
    { t: 31, type: 'context_changed', agent: 's3', delta: 120 },
    { t: 34.5, type: 'agent_finished', agent: 's3' },
    // The orchestrator
    { t: 38.5, type: 'agent_spawned', agent: 'lead' },
    { t: 39.5, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 40.5, type: 'context_changed', agent: 'lead', delta: 300 },
    { t: 42.5, type: 'agent_spawned', agent: 'w1', parent: 'lead' },
    { t: 44, type: 'brief_sent', from: 'lead', to: 'w1', tokens: 60, duration: 2.4 },
    { t: 46.5, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 46.5, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 48, type: 'context_changed', agent: 'w1', delta: 200 },
    { t: 51, type: 'result_returned', from: 'w1', to: 'lead', tokens: 120, duration: 2.4 },
    { t: 53.5, type: 'agent_finished', agent: 'w1' },
    { t: 53.7, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 55, type: 'context_changed', agent: 'lead', delta: 130 },
    // It decides it needs a second subagent only after reading the first result.
    { t: 62.5, type: 'agent_spawned', agent: 'w2', parent: 'lead' },
    { t: 64, type: 'brief_sent', from: 'lead', to: 'w2', tokens: 60, duration: 2.4 },
    { t: 66.5, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 66.5, type: 'agent_status_changed', agent: 'w2', status: 'working' },
    { t: 67.5, type: 'context_changed', agent: 'w2', delta: 180 },
    { t: 70, type: 'result_returned', from: 'w2', to: 'lead', tokens: 120, duration: 2.4 },
    { t: 72.5, type: 'agent_finished', agent: 'w2' },
    { t: 72.7, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 76, type: 'context_changed', agent: 'lead', delta: 60 },
    { t: 79.5, type: 'agent_finished', agent: 'lead' },
  ],
  steps: [
    {
      id: 'pipeline',
      at: 0,
      caption: 'A pipeline is a fixed line of agents, set up in advance by a person. Each one does one stage of the job, always in the same order.',
      camera: back,
    },
    {
      id: 'pass',
      at: 9.5,
      caption: 'The first stage does its work and passes its result to the next. That result is all the second stage has to work from.',
      notice: 'There is no line between them, because no agent here started or directs another.',
      highlight: ['s1', 's2'],
      camera: back,
    },
    {
      id: 'fixed',
      at: 22.5,
      caption: 'The work moves down the line until the last stage is done. Nobody decides anything on the way: the order was fixed before the work began.',
      camera: back,
    },
    {
      id: 'orchestrator',
      at: 37.5,
      caption: 'A second team does the same kind of job another way. One agent, the orchestrator, is in charge: it starts a subagent and hands it part of the job.',
      predict: {
        question: 'The subagent is doing its part. Where do you think its result will go?',
        options: ['On to the next agent in a line', 'Back to the orchestrator', 'Straight to a person'],
        answer: 1,
      },
      highlight: FIRST,
      camera: front,
    },
    {
      id: 'decide',
      at: 50.5,
      caption: 'The result comes back to the orchestrator. It reads the result and then decides what to do next.',
      notice: 'Nothing is planned beyond this point yet. The next step depends on what came back.',
      highlight: FIRST,
      camera: front,
    },
    {
      id: 'adapt',
      at: 61.5,
      caption: 'This time it decides a second subagent is needed, so it starts one. A pipeline could not have changed its plan like this.',
      highlight: TEAM,
      camera: front,
    },
    {
      id: 'compare',
      at: 74.5,
      caption: 'A pipeline is simple and easy to predict. An orchestrator can adapt, but every result has to pass through its one context window.',
      notice: "The orchestrator's ring is the fullest on screen. Each pipeline stage holds only its own stage.",
      camera: all,
    },
  ],
};
