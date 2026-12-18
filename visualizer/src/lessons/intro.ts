import type { LessonScript } from './types';
import { STACK_LIFT, view } from './views';

// These look higher than other lessons, at the same angle, so each whole stack and its caller are in view.
const left = view(-6.6, 2, 18, STACK_LIFT);
const right = view(8, 2, 18, STACK_LIFT);
const close = view(-5.2, 2.4, 13);

/**
 * The introduction, between lesson 0 and lesson 1. Learners already know the
 * agent loop and the harness, so this maps those ideas onto orchestrators and
 * subagents: a subagent runs the same loop in the same harness, its caller is
 * the orchestrator, its request is the brief and its answer is the result,
 * and it uses the same tools (or fewer) with a context window of its own.
 */
export const intro: LessonScript = {
  id: 'orchestrators-and-subagents',
  title: 'Introduction: Harness, orchestrator and subagent',
  principle: 'A subagent runs the same agent loop as its orchestrator, in the same harness, with the orchestrator as its caller.',
  takeaway: 'To a subagent, its orchestrator is the caller: the brief is its request and its result is its answer, and it uses the harness\'s tools with a context window of its own.',
  duration: 96,
  layout: {
    agents: [
      { id: 'main', name: 'main agent', position: [-5.7, 0, 1.6], orchestrator: true, contextBudget: 1000 },
      { id: 'searcher', name: 'searcher', position: [-3.1, 0, 3.8], contextBudget: 500, tools: ['read file'] },
      { id: 'lead', name: 'orchestrator', position: [8.7, 0, 1.6], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'worker-1', position: [6.1, 0, 3.8], contextBudget: 500, tools: ['read file'] },
      { id: 'w2', name: 'worker-2', position: [11.3, 0, 3.8], contextBudget: 500, tools: ['read file'] },
    ],
    harnesses: [
      {
        id: 'assistant',
        label: 'a coding assistant',
        around: ['main', 'searcher'],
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
    // The stack they know: a person's request, the loop, a tool
    { t: 1, type: 'harness_started', harness: 'assistant' },
    { t: 2, type: 'agent_spawned', agent: 'main' },
    { t: 3.5, type: 'request_received', harness: 'assistant', agent: 'main', tokens: 60, duration: 2.2, text: 'Why are the login tests failing?' },
    { t: 6, type: 'agent_status_changed', agent: 'main', status: 'working' },
    { t: 6.5, type: 'agent_turn', agent: 'main', duration: 5 },
    { t: 8.5, type: 'tool_call', agent: 'main', tool: 'read file', tokens: 120, duration: 1.6 },
    // Start subagent is a tool
    { t: 12.5, type: 'agent_turn', agent: 'main', duration: 5 },
    { t: 14, type: 'tool_call', agent: 'main', tool: 'start subagent', duration: 1.4 },
    { t: 15.5, type: 'agent_spawned', agent: 'searcher', parent: 'main' },
    // The orchestrator is the subagent's caller: its brief is the request
    { t: 20, type: 'agent_status_changed', agent: 'main', status: 'waiting' },
    { t: 21, type: 'brief_sent', from: 'main', to: 'searcher', tokens: 40, duration: 2.4 },
    // Its own loop, the same tools
    { t: 29.5, type: 'tools_granted', agent: 'searcher', duration: 4.5 },
    { t: 30, type: 'agent_status_changed', agent: 'searcher', status: 'working' },
    { t: 31, type: 'agent_turn', agent: 'searcher', duration: 6 },
    { t: 33.5, type: 'tool_call', agent: 'searcher', tool: 'read file', tokens: 200, duration: 1.6 },
    // Its result is its answer, and goes to its caller
    { t: 40, type: 'result_returned', from: 'searcher', to: 'main', tokens: 40, duration: 2.4 },
    { t: 43, type: 'agent_finished', agent: 'searcher' },
    // The orchestrator answers the person
    { t: 45.5, type: 'agent_status_changed', agent: 'main', status: 'working' },
    { t: 46, type: 'skill_loaded', agent: 'main', skill: 'code review', tokens: 120, duration: 2 },
    { t: 49.5, type: 'answer_sent', harness: 'assistant', agent: 'main', tokens: 50, duration: 2, text: 'Two login tests fail because the session timeout changed. I can update them to the new value.' },
    { t: 52, type: 'agent_finished', agent: 'main' },
    // The same mapping in a program a schedule starts
    { t: 55, type: 'harness_started', harness: 'program' },
    { t: 56, type: 'agent_spawned', agent: 'lead' },
    { t: 57, type: 'request_received', harness: 'program', agent: 'lead', tokens: 40, duration: 2.2, text: "Nightly run: summarise yesterday's error logs." },
    { t: 59.5, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 60, type: 'agent_turn', agent: 'lead', duration: 4 },
    { t: 61, type: 'tool_call', agent: 'lead', tool: 'start subagent', duration: 1.4 },
    { t: 62.5, type: 'agent_spawned', agent: 'w1', parent: 'lead' },
    { t: 63, type: 'agent_spawned', agent: 'w2', parent: 'lead' },
    { t: 64, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 64.5, type: 'brief_sent', from: 'lead', to: 'w1', tokens: 40, duration: 2.2 },
    { t: 64.5, type: 'brief_sent', from: 'lead', to: 'w2', tokens: 40, duration: 2.2 },
    // Done: the program answers and stops
    { t: 67.5, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 67.5, type: 'agent_status_changed', agent: 'w2', status: 'working' },
    { t: 68.5, type: 'tool_call', agent: 'w1', tool: 'read file', tokens: 150, duration: 1.6 },
    { t: 69.5, type: 'tool_call', agent: 'w2', tool: 'read file', tokens: 150, duration: 1.6 },
    { t: 72, type: 'result_returned', from: 'w1', to: 'lead', tokens: 30, duration: 2.2 },
    { t: 73.5, type: 'result_returned', from: 'w2', to: 'lead', tokens: 30, duration: 2.2 },
    { t: 75, type: 'agent_finished', agent: 'w1' },
    { t: 76, type: 'agent_finished', agent: 'w2' },
    { t: 76, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 77, type: 'answer_sent', harness: 'program', agent: 'lead', tokens: 40, duration: 2, text: 'Summary saved: 3 new errors, 1 fixed.' },
    { t: 79.5, type: 'agent_finished', agent: 'lead' },
    { t: 81, type: 'harness_stopped', harness: 'program' },
    // Folded: every sphere stands for this stack
    { t: 85, type: 'harness_folded', harness: 'assistant' },
  ],
  steps: [
    {
      id: 'recap',
      at: 0,
      caption: 'You know this stack: a harness runs the agent loop, with its tools and skills below it, and a person calls it from outside. The agent the person talks to is about to hand out part of its job.',
      notice: 'The screen in the harness ring is what the person sees: their request, typed out.',
      highlight: ['main'],
      camera: left,
    },
    {
      id: 'start-subagent',
      at: 12,
      caption: 'To hand out work, the main agent calls one more tool: start subagent. That makes it an orchestrator, and the new agent a subagent.',
      highlight: ['main', 'searcher'],
      camera: left,
    },
    {
      id: 'caller',
      at: 20,
      caption: "To the subagent, the orchestrator is the caller. The orchestrator's brief arrives just as the person's request did.",
      notice: 'Its context window starts with the brief and nothing else.',
      highlight: ['main', 'searcher'],
      tags: [
        { agent: 'main', text: "searcher's caller" },
        { agent: 'searcher', text: 'its request: the brief' },
      ],
      camera: left,
    },
    {
      id: 'same-tools',
      at: 29,
      caption: 'It runs its own loop in the same harness, with the same tools or fewer. Here it may only read files, and it cannot start subagents of its own.',
      notice: 'Same tools, separate context windows.',
      highlight: ['main', 'searcher'],
      camera: left,
    },
    {
      id: 'result',
      at: 39,
      caption: "Its result goes back to its caller, the orchestrator, as an answer goes back to a person. Only the result enters the orchestrator's context window.",
      notice: "Nothing the subagent does appears on the person's screen.",
      highlight: ['main', 'searcher'],
      tags: [
        { agent: 'main', text: "searcher's caller" },
        { agent: 'searcher', text: 'its answer: the result' },
      ],
      camera: left,
    },
    {
      id: 'answer',
      at: 45,
      caption: 'The orchestrator loads its review skill, checks the result, and answers the person. The person never talks to the subagent.',
      notice: "The answer streams onto the person's screen as it arrives.",
      highlight: ['main'],
      camera: left,
    },
    {
      id: 'own-program',
      at: 54,
      caption: "The same mapping holds in a program you write and trigger. The schedule is the orchestrator's caller, and the orchestrator is each worker's caller.",
      notice: 'The lab scripts, such as team.sh in lab 1, are small programs like this.',
      highlight: ['lead', 'w1', 'w2'],
      tags: [{ agent: 'lead', text: "the workers' caller" }],
      camera: right,
    },
    {
      id: 'stops',
      at: 68,
      caption: 'When the job is done, the program sends its answer and stops. Its team exists only while it runs.',
      notice: 'The stack fades away, and its team with it: nothing is left running.',
      camera: right,
    },
    {
      id: 'fold',
      at: 84,
      caption: 'From now on, the lessons draw each agent as just its sphere. Every sphere stands for this stack, whether it is an orchestrator or a subagent.',
      notice: 'A subagent\'s caller is always the orchestrator that started it.',
      camera: close,
    },
  ],
};
