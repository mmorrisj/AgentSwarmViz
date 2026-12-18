import type { LessonScript } from './types';
import { STACK_LIFT, view } from './views';

// These look higher than other lessons, at the same angle, so each whole stack and its caller are in view.
const left = view(-6.6, 2, 18, STACK_LIFT);
const right = view(8, 2, 18, STACK_LIFT);
// At the end only the coding assistant is still running, so the last view frames it alone.
const last = view(-6.6, 2, 19.5, STACK_LIFT);

/**
 * Introduction 2, between introduction 1 and lesson 1: what an orchestrator
 * and a subagent are, and where they live. A subagent is another loop in the
 * same harness, started with a tool, using the same shelf of tools but its
 * own context window.
 */
export const intro: LessonScript = {
  id: 'orchestrators-and-subagents',
  title: 'Introduction 2: Orchestrators and subagents',
  principle: 'A subagent is another agent loop, started with a tool, that shares its harness\'s tools but has its own context window.',
  takeaway: 'An orchestrator starts subagents with a tool; each runs its own loop with the same tools and its own context window, in a tool you use or in a program you write and trigger.',
  duration: 104,
  layout: {
    agents: [
      { id: 'main', name: 'main agent', position: [-5.7, 0, 1.6], orchestrator: true, contextBudget: 1000 },
      { id: 'searcher', name: 'searcher', position: [-8.3, 0, 3.8], contextBudget: 500, tools: ['read file'] },
      { id: 'reviewer', name: 'reviewer', position: [-3.1, 0, 3.8], contextBudget: 500, tools: ['read file', 'run tests', 'code review'] },
      { id: 'lead', name: 'orchestrator', position: [8.7, 0, 1.6], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'worker-1', position: [6.1, 0, 3.8], contextBudget: 500, tools: ['read file'] },
      { id: 'w2', name: 'worker-2', position: [11.3, 0, 3.8], contextBudget: 500, tools: ['read file'] },
    ],
    harnesses: [
      {
        id: 'assistant',
        label: 'a coding assistant',
        around: ['main', 'searcher', 'reviewer'],
        ports: true,
        caller: { kind: 'person', name: 'person' },
        shelf: [
          { name: 'read file', kind: 'tool' },
          { name: 'run tests', kind: 'tool' },
          { name: 'start subagent', kind: 'tool' },
          { name: 'code review', kind: 'skill' },
        ],
        extent: { min: [-11.2, -2.8], max: [-0.4, 6] },
      },
      {
        id: 'program',
        label: 'your own program',
        around: ['lead', 'w1', 'w2'],
        ports: true,
        caller: { kind: 'schedule', name: 'nightly schedule' },
        shelf: [
          { name: 'read file', kind: 'tool' },
          { name: 'start subagent', kind: 'tool' },
        ],
        extent: { min: [3.4, -2.8], max: [14.2, 6] },
      },
    ],
  },
  events: [
    // A subagent is started with a tool
    { t: 1, type: 'harness_started', harness: 'assistant' },
    { t: 2, type: 'agent_spawned', agent: 'main' },
    { t: 3.5, type: 'request_received', harness: 'assistant', agent: 'main', tokens: 60, duration: 2.2 },
    { t: 6, type: 'agent_status_changed', agent: 'main', status: 'working' },
    { t: 6.5, type: 'agent_turn', agent: 'main', duration: 6 },
    { t: 9.5, type: 'tool_call', agent: 'main', tool: 'start subagent', duration: 1.4 },
    { t: 11, type: 'agent_spawned', agent: 'searcher', parent: 'main' },
    // It runs in the same harness, with the tools it is allowed
    { t: 13.5, type: 'tools_granted', agent: 'searcher', duration: 4.5 },
    { t: 13.5, type: 'agent_status_changed', agent: 'main', status: 'waiting' },
    { t: 15, type: 'brief_sent', from: 'main', to: 'searcher', tokens: 40, duration: 2.2 },
    { t: 18, type: 'agent_status_changed', agent: 'searcher', status: 'working' },
    // It reaches for the same tool on the same shelf
    { t: 22, type: 'agent_turn', agent: 'searcher', duration: 5 },
    { t: 24.5, type: 'tool_call', agent: 'searcher', tool: 'read file', tokens: 200, duration: 1.6 },
    { t: 28, type: 'result_returned', from: 'searcher', to: 'main', tokens: 40, duration: 2.2 },
    { t: 30.5, type: 'agent_finished', agent: 'searcher' },
    // A subagent set up in advance, with its own allowed tools
    { t: 32, type: 'agent_status_changed', agent: 'main', status: 'working' },
    { t: 33, type: 'tool_call', agent: 'main', tool: 'start subagent', duration: 1.4 },
    { t: 34.5, type: 'agent_spawned', agent: 'reviewer', parent: 'main' },
    { t: 35, type: 'tools_granted', agent: 'reviewer', duration: 4.5 },
    { t: 36, type: 'agent_status_changed', agent: 'main', status: 'waiting' },
    { t: 36, type: 'brief_sent', from: 'main', to: 'reviewer', tokens: 60, duration: 2.2 },
    { t: 39, type: 'agent_status_changed', agent: 'reviewer', status: 'working' },
    { t: 40, type: 'skill_loaded', agent: 'reviewer', skill: 'code review', tokens: 120, duration: 2 },
    { t: 43, type: 'tool_call', agent: 'reviewer', tool: 'run tests', tokens: 80, duration: 1.6 },
    { t: 46, type: 'result_returned', from: 'reviewer', to: 'main', tokens: 30, duration: 2.2 },
    { t: 48.5, type: 'agent_finished', agent: 'reviewer' },
    // The orchestrator answers
    { t: 49, type: 'agent_status_changed', agent: 'main', status: 'working' },
    { t: 50.5, type: 'answer_sent', harness: 'assistant', agent: 'main', tokens: 50, duration: 2 },
    { t: 53.5, type: 'agent_finished', agent: 'main' },
    // Your own program, started by a trigger
    { t: 57, type: 'harness_started', harness: 'program' },
    { t: 58.5, type: 'agent_spawned', agent: 'lead' },
    { t: 59.5, type: 'request_received', harness: 'program', agent: 'lead', tokens: 40, duration: 2.2 },
    { t: 62, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    // It builds its team from the same shelf
    { t: 64, type: 'agent_turn', agent: 'lead', duration: 4 },
    { t: 65, type: 'tool_call', agent: 'lead', tool: 'start subagent', duration: 1.4 },
    { t: 66.5, type: 'agent_spawned', agent: 'w1', parent: 'lead' },
    { t: 67, type: 'agent_spawned', agent: 'w2', parent: 'lead' },
    { t: 68, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 69, type: 'brief_sent', from: 'lead', to: 'w1', tokens: 40, duration: 2.2 },
    { t: 69, type: 'brief_sent', from: 'lead', to: 'w2', tokens: 40, duration: 2.2 },
    { t: 71.5, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 71.5, type: 'agent_status_changed', agent: 'w2', status: 'working' },
    { t: 72.5, type: 'tool_call', agent: 'w1', tool: 'read file', tokens: 150, duration: 1.6 },
    { t: 73.5, type: 'tool_call', agent: 'w2', tool: 'read file', tokens: 150, duration: 1.6 },
    // The job is done and the program stops
    { t: 77.5, type: 'result_returned', from: 'w1', to: 'lead', tokens: 30, duration: 2.2 },
    { t: 79, type: 'result_returned', from: 'w2', to: 'lead', tokens: 30, duration: 2.2 },
    { t: 80, type: 'agent_finished', agent: 'w1' },
    { t: 81.5, type: 'agent_finished', agent: 'w2' },
    { t: 81.5, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 82.5, type: 'answer_sent', harness: 'program', agent: 'lead', tokens: 40, duration: 2 },
    { t: 85, type: 'agent_finished', agent: 'lead' },
    { t: 86.5, type: 'harness_stopped', harness: 'program' },
  ],
  steps: [
    {
      id: 'start-subagent',
      at: 0,
      caption: 'This harness has one more tool: start subagent. An agent that uses it to hand out work is called an orchestrator.',
      notice: 'The person only ever talks to the harness and its main agent.',
      highlight: ['main'],
      camera: left,
    },
    {
      id: 'same-harness',
      at: 13,
      caption: 'The subagent runs in the same harness, with its own loop and its own empty context window. The tools it may use light up.',
      notice: 'It may only read files. It cannot start subagents of its own, so the team stays one level deep.',
      highlight: ['main', 'searcher'],
      camera: left,
    },
    {
      id: 'same-tools',
      at: 22,
      caption: "To read a file, it reaches for the same tool on the same shelf. Same tools, separate context windows.",
      notice: "Its ring fills, but the orchestrator's does not: only the result comes back.",
      highlight: ['main', 'searcher'],
      camera: left,
    },
    {
      id: 'set-up',
      at: 32,
      caption: 'Subagents can also be set up in the harness in advance, each with a job and the tools it may use. This reviewer may run tests and load the code review skill.',
      notice: "In Claude Code, for example, these are files saved in the project's .claude/agents folder.",
      highlight: ['main', 'reviewer'],
      camera: left,
    },
    {
      id: 'answer',
      at: 50,
      caption: 'The orchestrator combines the results and its answer goes out. The person who asked only ever talks to the orchestrator.',
      highlight: ['main'],
      camera: left,
    },
    {
      id: 'own-program',
      at: 56,
      caption: "A harness can also be a program you write, started by a trigger such as a nightly schedule. The trigger's request comes in just as a person's would.",
      notice: 'The lab scripts, such as team.sh in lab 1, are small programs like this.',
      highlight: ['lead'],
      camera: right,
    },
    {
      id: 'built',
      at: 64,
      caption: 'Each time it runs, the program builds the team it needs, from the same shelf of tools.',
      highlight: ['lead', 'w1', 'w2'],
      camera: right,
    },
    {
      id: 'stops',
      at: 77,
      caption: 'When the job is done, the answer goes out and the program stops. The team exists only while its program runs.',
      notice: 'The frame fades away, and its team with it: nothing is left running.',
      camera: right,
    },
    {
      id: 'same-picture',
      at: 92,
      caption: 'Wherever the orchestrator lives, the picture is the same: it hands out work, and each subagent does one part with shared tools and its own context window.',
      notice: 'In a tool you use, set up inside that tool, or in a program you write and trigger: these are the places you will meet orchestrators.',
      camera: last,
    },
  ],
};
