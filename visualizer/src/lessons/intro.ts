import type { LessonScript } from './types';
import { view } from './views';

// Views pull back far enough that the whole frame, and the harness's name on its front edge, stay in sight.
const left = view(-5, 1.6, 14.5);
const right = view(5, 1.6, 14.5);
const both = view(0, 1.4, 19.5);

/**
 * The introduction, between lesson 0 and lesson 1: what an orchestrator and a
 * subagent are, and where they run. Its one new form is the harness, the
 * program that runs agents, drawn as a frame round them.
 */
export const intro: LessonScript = {
  id: 'orchestrators-and-subagents',
  title: 'Introduction: Orchestrators and subagents',
  principle: 'Every agent runs inside a harness, the program that keeps it going, and the orchestrator is the agent that hands work to subagents.',
  takeaway: 'An orchestrator is the agent that hands out work and a subagent is one it starts, and both run inside a harness: a tool you use, set up in that tool, or a program you write and trigger.',
  duration: 90,
  layout: {
    agents: [
      { id: 'main', name: 'main agent', position: [-5, 0, -0.5], orchestrator: true, contextBudget: 1000 },
      { id: 'searcher', name: 'searcher', position: [-7.2, 0, 2.4], contextBudget: 500 },
      { id: 'reviewer', name: 'reviewer', position: [-2.8, 0, 2.4], contextBudget: 500 },
      { id: 'lead', name: 'orchestrator', position: [5, 0, -0.5], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'worker-1', position: [2.8, 0, 2.4], contextBudget: 500 },
      { id: 'w2', name: 'worker-2', position: [7.2, 0, 2.4], contextBudget: 500 },
    ],
    harnesses: [
      { id: 'assistant', label: 'a coding assistant', around: ['main', 'searcher', 'reviewer'] },
      { id: 'program', label: 'your own program', around: ['lead', 'w1', 'w2'] },
    ],
  },
  events: [
    // The harness itself: a tool a person uses
    { t: 1, type: 'harness_started', harness: 'assistant' },
    { t: 2.5, type: 'agent_spawned', agent: 'main' },
    { t: 5, type: 'agent_status_changed', agent: 'main', status: 'working' },
    { t: 7, type: 'context_changed', agent: 'main', delta: 150 },
    // The main agent starts a subagent: it is the orchestrator
    { t: 12.5, type: 'agent_spawned', agent: 'searcher', parent: 'main' },
    { t: 14, type: 'agent_status_changed', agent: 'main', status: 'waiting' },
    { t: 15.5, type: 'brief_sent', from: 'main', to: 'searcher', tokens: 40, duration: 2.4 },
    { t: 18.2, type: 'agent_status_changed', agent: 'searcher', status: 'working' },
    { t: 19, type: 'context_changed', agent: 'searcher', delta: 200 },
    { t: 21.5, type: 'result_returned', from: 'searcher', to: 'main', tokens: 40, duration: 2.4 },
    { t: 24, type: 'agent_finished', agent: 'searcher' },
    // A subagent set up in the harness in advance
    { t: 25.5, type: 'agent_status_changed', agent: 'main', status: 'working' },
    { t: 27, type: 'agent_spawned', agent: 'reviewer', parent: 'main' },
    { t: 28.5, type: 'agent_status_changed', agent: 'main', status: 'waiting' },
    { t: 29.5, type: 'brief_sent', from: 'main', to: 'reviewer', tokens: 60, duration: 2.4 },
    { t: 32.2, type: 'agent_status_changed', agent: 'reviewer', status: 'working' },
    { t: 33, type: 'context_changed', agent: 'reviewer', delta: 150 },
    { t: 35, type: 'result_returned', from: 'reviewer', to: 'main', tokens: 30, duration: 2.4 },
    { t: 37.5, type: 'agent_finished', agent: 'reviewer' },
    { t: 39.5, type: 'agent_finished', agent: 'main' },
    // Your own program, started by a trigger
    { t: 42, type: 'harness_started', harness: 'program' },
    { t: 44.5, type: 'agent_spawned', agent: 'lead' },
    { t: 46, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 47, type: 'context_changed', agent: 'lead', delta: 100 },
    // It builds the team it needs
    { t: 53, type: 'agent_spawned', agent: 'w1', parent: 'lead' },
    { t: 53.6, type: 'agent_spawned', agent: 'w2', parent: 'lead' },
    { t: 54.5, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 55.5, type: 'brief_sent', from: 'lead', to: 'w1', tokens: 40, duration: 2.2 },
    { t: 55.5, type: 'brief_sent', from: 'lead', to: 'w2', tokens: 40, duration: 2.2 },
    { t: 58, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 58, type: 'agent_status_changed', agent: 'w2', status: 'working' },
    { t: 59, type: 'context_changed', agent: 'w1', delta: 200 },
    { t: 59, type: 'context_changed', agent: 'w2', delta: 200 },
    // The job is done and the program stops
    { t: 64.5, type: 'result_returned', from: 'w1', to: 'lead', tokens: 30, duration: 2.2 },
    { t: 66, type: 'result_returned', from: 'w2', to: 'lead', tokens: 30, duration: 2.2 },
    { t: 67, type: 'agent_finished', agent: 'w1' },
    { t: 68.5, type: 'agent_finished', agent: 'w2' },
    { t: 69, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 70.5, type: 'agent_finished', agent: 'lead' },
    { t: 72.5, type: 'harness_stopped', harness: 'program' },
  ],
  steps: [
    {
      id: 'harness',
      at: 0,
      caption: 'An agent is a language model kept running by a program, which carries out the actions the model asks for. That program is called the harness, drawn as a frame round the agents it runs.',
      notice: 'Here the harness is a coding assistant: a tool a person types requests into.',
      highlight: ['main'],
      camera: left,
    },
    {
      id: 'orchestrator',
      at: 11,
      caption: 'When a job is big, the agent can ask its harness to start a helper with its own context window. The helper is a subagent, and the agent that hands out the work is the orchestrator.',
      notice: 'Here the harness itself provides the orchestrator: the main agent a person talks to decides when to start subagents.',
      highlight: ['main', 'searcher'],
      camera: left,
    },
    {
      id: 'set-up',
      at: 25,
      caption: 'Subagents can also be set up in the harness in advance, each with a name, a job and its own instructions. The orchestrator picks the one whose job fits.',
      notice: 'For example, a "reviewer" subagent described in a settings file that is saved with a project.',
      highlight: ['main', 'reviewer'],
      camera: left,
    },
    {
      id: 'own-program',
      at: 41,
      caption: 'A harness can also be a program you write yourself, started by a trigger such as a nightly schedule or new code arriving. Nobody has to be watching it.',
      notice: 'The lab scripts, such as team.sh in lab 1, are small programs like this.',
      highlight: ['lead'],
      camera: right,
    },
    {
      id: 'built',
      at: 52,
      caption: 'Each time it starts, your program builds the team it needs: an orchestrator, which starts its subagents and sends each one a brief.',
      highlight: ['lead', 'w1', 'w2'],
      camera: right,
    },
    {
      id: 'stops',
      at: 64,
      caption: 'When the job is done, the results come back, the program saves the answer, and it stops. The team exists only while its program runs.',
      notice: 'The frame fades away, and its team with it: nothing is left running.',
      camera: right,
    },
    {
      id: 'same-picture',
      at: 78,
      caption: 'Wherever the orchestrator lives, the picture is the same: it hands out work, and each subagent does one part in its own context window.',
      notice: 'In a tool you use, set up inside that tool, or in a program you write and trigger: these are the places you will meet orchestrators.',
      camera: both,
    },
  ],
};
