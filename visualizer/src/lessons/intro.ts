import type { LessonScript } from './types';
import { STACK_LIFT, view } from './views';

// Each step's view follows what the caption talks about. The wide views look higher than other
// lessons, at the same angle, so a whole stack and its caller are in view.
const wide = view(-5.8, 1.2, 20, STACK_LIFT - 0.5);
/** The loop: an agent and the tool ring it reaches up to. */
const loopCam = view(-5.8, 1.6, 14, 0.2);
/** The floor: the orchestrator and its subagents, for briefs and results. */
const pairCam = view(-5.6, 3.2, 11.5, 0.2);
const right = view(8.8, 1.2, 20, STACK_LIFT - 0.5);
const close = view(-5.8, 2.4, 13);
/** Out of sight while the second harness is explained, so its stack does not show behind the legend. */
const FIRST_TEAM = ['main', 'searcher', 'tester'];

/**
 * The introduction, between lesson 0 and lesson 1. It shows the harness and
 * the agent loop, then maps them onto orchestrators and subagents: a subagent runs the same loop in the same harness, its caller is
 * the orchestrator, its request is the brief and its answer is the result,
 * and it uses the same tools (or fewer) with a context window of its own.
 */
export const intro: LessonScript = {
  id: 'orchestrators-and-subagents',
  title: 'Introduction: Harness, orchestrator and subagent',
  principle: 'A subagent runs the same agent loop as its orchestrator, in the same harness, with the orchestrator as its caller.',
  takeaway: 'To a subagent, its orchestrator is the caller: the brief is its request and its result is its answer, and it uses the harness\'s tools with a context window of its own.',
  duration: 120,
  layout: {
    agents: [
      { id: 'main', name: 'main agent', position: [-5.7, 0, 1.6], orchestrator: true, contextBudget: 1000 },
      { id: 'searcher', name: 'searcher', position: [-3.1, 0, 3.8], contextBudget: 500, tools: ['read file'] },
      { id: 'tester', name: 'tester', position: [-8.3, 0, 3.8], contextBudget: 500, tools: ['read file', 'run tests'] },
      { id: 'lead', name: 'orchestrator', position: [8.7, 0, 1.6], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'worker-1', position: [6.1, 0, 3.8], contextBudget: 500, tools: ['read file'] },
      { id: 'w2', name: 'worker-2', position: [11.3, 0, 3.8], contextBudget: 500, tools: ['read file'] },
    ],
    harnesses: [
      {
        id: 'assistant',
        label: 'a coding assistant',
        around: ['main', 'searcher', 'tester'],
        ports: true,
        caller: { kind: 'person', name: 'person' },
        machine: 'this computer: files and shell',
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
        machine: 'the server it runs on',
        shelf: [
          { name: 'read file', kind: 'tool' },
          { name: 'start subagent', kind: 'tool' },
        ],
        extent: { min: [3.4, -2.8], max: [14.2, 6] },
      },
    ],
  },
  events: [
    // The stack they know: a person's request
    { t: 1, type: 'harness_started', harness: 'assistant' },
    { t: 2, type: 'agent_spawned', agent: 'main' },
    { t: 3.5, type: 'request_received', harness: 'assistant', agent: 'main', tokens: 60, duration: 2.2, text: 'Why are the login tests failing?' },
    // The loop: think, call a tool, the result comes back into its context
    { t: 11.5, type: 'agent_status_changed', agent: 'main', status: 'working' },
    { t: 12.5, type: 'agent_turn', agent: 'main', duration: 7 },
    { t: 14, type: 'tool_call', agent: 'main', tool: 'read file', tokens: 120, duration: 3.2 },
    // Start subagent is a tool, and here it is called twice
    { t: 24.5, type: 'agent_turn', agent: 'main', duration: 6 },
    { t: 25.5, type: 'tool_call', agent: 'main', tool: 'start subagent', duration: 3 },
    { t: 28.5, type: 'agent_spawned', agent: 'searcher', parent: 'main' },
    { t: 29, type: 'agent_spawned', agent: 'tester', parent: 'main' },
    // The orchestrator is each subagent's caller: its brief is the request
    { t: 32, type: 'agent_status_changed', agent: 'main', status: 'waiting' },
    { t: 33, type: 'brief_sent', from: 'main', to: 'searcher', tokens: 40, duration: 2.4 },
    { t: 33.5, type: 'brief_sent', from: 'main', to: 'tester', tokens: 40, duration: 2.4 },
    // Each runs its own loop, at the same time, with the same tools or fewer
    { t: 41.5, type: 'tools_granted', agent: 'searcher', duration: 4 },
    { t: 42, type: 'tools_granted', agent: 'tester', duration: 4 },
    { t: 42.5, type: 'agent_status_changed', agent: 'searcher', status: 'working' },
    { t: 42.5, type: 'agent_status_changed', agent: 'tester', status: 'working' },
    { t: 43.5, type: 'agent_turn', agent: 'searcher', duration: 6.5 },
    { t: 44, type: 'agent_turn', agent: 'tester', duration: 6.5 },
    { t: 45.5, type: 'tool_call', agent: 'searcher', tool: 'read file', tokens: 160, duration: 3 },
    { t: 46.1, type: 'tool_call', agent: 'tester', tool: 'run tests', tokens: 200, duration: 3 },
    { t: 50.5, type: 'agent_turn', agent: 'searcher', duration: 6 },
    { t: 51, type: 'agent_turn', agent: 'tester', duration: 6 },
    { t: 52, type: 'tool_call', agent: 'searcher', tool: 'read file', tokens: 120, duration: 3 },
    { t: 52.6, type: 'tool_call', agent: 'tester', tool: 'read file', tokens: 120, duration: 3 },
    // Each result is that subagent's answer, and goes to its caller
    { t: 58, type: 'result_returned', from: 'searcher', to: 'main', tokens: 40, duration: 2.4 },
    { t: 59.5, type: 'result_returned', from: 'tester', to: 'main', tokens: 40, duration: 2.4 },
    { t: 61, type: 'agent_finished', agent: 'searcher' },
    { t: 62.5, type: 'agent_finished', agent: 'tester' },
    // The orchestrator answers the person
    { t: 68.5, type: 'agent_status_changed', agent: 'main', status: 'working' },
    { t: 69, type: 'skill_loaded', agent: 'main', skill: 'code review', tokens: 120, duration: 2.4 },
    { t: 72.5, type: 'answer_sent', harness: 'assistant', agent: 'main', tokens: 50, duration: 2, text: 'Two login tests fail because the session timeout changed. I can update them to the new value.' },
    { t: 76, type: 'agent_finished', agent: 'main' },
    // The same mapping in a program a schedule starts
    { t: 79, type: 'harness_started', harness: 'program' },
    { t: 80, type: 'agent_spawned', agent: 'lead' },
    { t: 81, type: 'request_received', harness: 'program', agent: 'lead', tokens: 40, duration: 2.2, text: "Nightly run: summarise yesterday's error logs." },
    { t: 83.5, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 84, type: 'agent_turn', agent: 'lead', duration: 4 },
    { t: 84.5, type: 'tool_call', agent: 'lead', tool: 'start subagent', duration: 2.4 },
    { t: 87, type: 'agent_spawned', agent: 'w1', parent: 'lead' },
    { t: 87.5, type: 'agent_spawned', agent: 'w2', parent: 'lead' },
    { t: 88, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 88.5, type: 'brief_sent', from: 'lead', to: 'w1', tokens: 40, duration: 2.2 },
    { t: 88.5, type: 'brief_sent', from: 'lead', to: 'w2', tokens: 40, duration: 2.2 },
    { t: 91, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 91, type: 'agent_status_changed', agent: 'w2', status: 'working' },
    { t: 91.5, type: 'agent_turn', agent: 'w1', duration: 4.5 },
    { t: 92, type: 'agent_turn', agent: 'w2', duration: 4.5 },
    { t: 92.5, type: 'tool_call', agent: 'w1', tool: 'read file', tokens: 150, duration: 2.6 },
    { t: 93, type: 'tool_call', agent: 'w2', tool: 'read file', tokens: 150, duration: 2.6 },
    // Done: the program answers and stops
    { t: 97, type: 'result_returned', from: 'w1', to: 'lead', tokens: 30, duration: 2.2 },
    { t: 98.5, type: 'result_returned', from: 'w2', to: 'lead', tokens: 30, duration: 2.2 },
    { t: 100, type: 'agent_finished', agent: 'w1' },
    { t: 101, type: 'agent_finished', agent: 'w2' },
    { t: 101, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 102, type: 'answer_sent', harness: 'program', agent: 'lead', tokens: 40, duration: 2, text: 'Summary saved: 3 new errors, 1 fixed.' },
    { t: 104.5, type: 'agent_finished', agent: 'lead' },
    { t: 106, type: 'harness_stopped', harness: 'program' },
    // Folded: every sphere stands for this stack
    { t: 109, type: 'harness_folded', harness: 'assistant' },
  ],
  steps: [
    {
      id: 'recap',
      at: 0,
      caption: "A person calls the harness, the program round the agent. It runs the agent's loop, and its tools and skills reach the machine.",
      notice: "The top ring is the screen, showing the person's request.",
      highlight: ['main'],
      camera: wide,
    },
    {
      id: 'loop',
      at: 11,
      caption: "The agent's loop: the agent decides and calls a tool, the harness runs it, and the result comes back into its context window. Then it decides again.",
      notice: 'Watch the call go up and the result come back.',
      highlight: ['main'],
      camera: loopCam,
    },
    {
      id: 'start-subagent',
      at: 24,
      caption: 'To hand out work, the main agent calls one more tool: start subagent. That makes it an orchestrator, and the new agents its subagents.',
      highlight: ['main', 'searcher', 'tester'],
      camera: wide,
    },
    {
      id: 'caller',
      at: 32,
      caption: "To each subagent, the orchestrator is the caller. The orchestrator's brief arrives just as the person's request did.",
      notice: 'Each context window starts with only its brief.',
      highlight: ['main', 'searcher', 'tester'],
      tags: [
        { agent: 'main', text: 'their caller' },
        { agent: 'searcher', text: 'its request: a brief' },
        { agent: 'tester', text: 'its request: a brief' },
      ],
      camera: pairCam,
    },
    {
      id: 'parallel',
      at: 41,
      caption: 'Each subagent now runs the same loop, on its own and at the same time: decide, call a tool, take in the result, decide again.',
      notice: 'Same harness, same tools or fewer, a separate context window each. The searcher may only read files.',
      predict: {
        question: 'Both subagents have read a lot. What do you think goes back to the orchestrator?',
        options: ['Only their results', 'Everything they read', 'Nothing at all'],
        answer: 0,
      },
      highlight: ['searcher', 'tester'],
      camera: loopCam,
    },
    {
      id: 'result',
      at: 57.5,
      caption: "Each result goes back to its caller, as an answer goes back to a person. Only the results enter the orchestrator's context window.",
      notice: "The person's screen shows none of their work.",
      highlight: ['main', 'searcher', 'tester'],
      tags: [
        { agent: 'main', text: 'their caller' },
        { agent: 'searcher', text: 'its answer: a result' },
        { agent: 'tester', text: 'its answer: a result' },
      ],
      // The notice is about the screen, so this view has it in sight.
      camera: wide,
    },
    {
      id: 'answer',
      at: 68,
      caption: 'The orchestrator loads a skill, instructions for reviewing, and then answers the person. The person never talks to a subagent.',
      notice: "The answer appears on the top ring, the person's screen.",
      highlight: ['main'],
      camera: wide,
    },
    {
      id: 'own-program',
      at: 78,
      caption: "The same mapping holds in a program you write and trigger. The schedule is the orchestrator's caller, and the orchestrator is each worker's caller.",
      notice: 'The lab scripts, such as team.sh in lab 1, are small programs like this. The meter adds this job to the first one.',
      highlight: ['lead', 'w1', 'w2'],
      hide: FIRST_TEAM,
      tags: [{ agent: 'lead', text: "the workers' caller" }],
      camera: right,
    },
    {
      id: 'stops',
      at: 96,
      caption: 'When the job is done, the program sends its answer and stops. Its team exists only while it runs.',
      notice: 'The stack fades away, and its team with it: nothing is left running.',
      hide: FIRST_TEAM,
      camera: right,
    },
    {
      id: 'fold',
      at: 108,
      caption: 'From now on, the lessons draw each agent as just its sphere. Every sphere stands for this stack, whether it is an orchestrator or a subagent.',
      notice: "A subagent's caller is always the orchestrator that started it.",
      camera: close,
    },
  ],
};
