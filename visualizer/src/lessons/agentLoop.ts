import type { LessonScript } from './types';
import { STACK_LIFT, view } from './views';

// Looks higher than other lessons, at the same angle, so the whole stack and the person beside it are in view.
const whole = view(-1, 1.4, 15, STACK_LIFT);
const close = view(0, 2.2, 10.5);

/**
 * Introduction 1, between lesson 0 and lesson 1: the agent loop. It opens up
 * the harness as a stack (the harness on top, its tools and skills below, the
 * agent on the floor, a person beside it) and shows the loop going round, then folds it all back into the sphere that
 * every later lesson draws.
 */
export const agentLoop: LessonScript = {
  id: 'the-agent-loop',
  title: 'Introduction 1: The agent loop',
  principle: 'An agent is a model that a harness runs in a loop: on each turn it reads its context, decides, and acts with a tool or a skill.',
  takeaway: 'Every agent is a loop run by a harness: a request comes in, the model thinks and uses tools and skills from the shelf, and an answer goes out.',
  duration: 70,
  layout: {
    agents: [{ id: 'agent', name: 'agent', position: [0, 0, 2.4], contextBudget: 1000 }],
    harnesses: [
      {
        id: 'assistant',
        label: 'a coding assistant',
        around: ['agent'],
        ports: true,
        caller: { kind: 'person', name: 'person' },
        shelf: [
          { name: 'read file', kind: 'tool' },
          { name: 'run tests', kind: 'tool' },
          { name: 'code review', kind: 'skill' },
        ],
        extent: { min: [-6, -2.6], max: [6, 5.4] },
      },
    ],
  },
  events: [
    { t: 1, type: 'harness_started', harness: 'assistant' },
    { t: 2.5, type: 'agent_spawned', agent: 'agent' },
    // A request comes in
    { t: 11, type: 'request_received', harness: 'assistant', agent: 'agent', tokens: 40, duration: 2.2 },
    { t: 13.5, type: 'agent_status_changed', agent: 'agent', status: 'working' },
    // Turn 1: think, then read a file
    { t: 18.5, type: 'agent_turn', agent: 'agent', duration: 8 },
    { t: 20, type: 'context_changed', agent: 'agent', delta: 60 },
    { t: 22.5, type: 'tool_call', agent: 'agent', tool: 'read file', tokens: 180, duration: 1.6 },
    // Turn 2: see what happened, then run the tests
    { t: 28.5, type: 'agent_turn', agent: 'agent', duration: 7 },
    { t: 31, type: 'tool_call', agent: 'agent', tool: 'run tests', tokens: 120, duration: 1.6 },
    // Turn 3: load a skill
    { t: 37.5, type: 'agent_turn', agent: 'agent', duration: 7 },
    { t: 39.5, type: 'skill_loaded', agent: 'agent', skill: 'code review', tokens: 150, duration: 2 },
    // Turn 4: nothing more to do, so the answer goes out
    { t: 47.5, type: 'agent_turn', agent: 'agent', duration: 4.5 },
    { t: 52.5, type: 'answer_sent', harness: 'assistant', agent: 'agent', tokens: 60, duration: 2 },
    { t: 55, type: 'agent_finished', agent: 'agent' },
    // Folded: from now on the sphere stands for the whole loop
    { t: 60, type: 'harness_folded', harness: 'assistant' },
  ],
  steps: [
    {
      id: 'harness',
      at: 0,
      caption: 'An agent is a language model kept running in a loop by a program called the harness. The harness is the slab on top, with the tools and skills it can run on the layer below.',
      notice: 'Here the harness is a coding assistant, and a person types requests into it.',
      camera: whole,
    },
    {
      id: 'request',
      at: 10,
      caption: "The person's request comes in through the harness and down into the agent's context window.",
      notice: 'The request is a document of instructions, like a brief.',
      camera: whole,
    },
    {
      id: 'turn',
      at: 18,
      caption: 'On each turn of the loop, the model reads its whole context window and decides what to do. Here it decides to read a file, so the harness runs that tool.',
      notice: 'One lap of the marker is one turn: think, act, then see what happened.',
      camera: whole,
    },
    {
      id: 'again',
      at: 28,
      caption: "The tool's answer joins the context window, and the next turn starts from there. This time the agent runs the tests.",
      notice: 'The ring fills a little more after every tool. Nothing is forgotten until it overflows.',
      camera: whole,
    },
    {
      id: 'skill',
      at: 37,
      caption: 'A skill is a card of ready-made instructions on the shelf. The harness loads it into the context window when the task calls for it.',
      notice: 'A tool does something; a skill tells the agent how to do something.',
      camera: whole,
    },
    {
      id: 'answer',
      at: 47,
      caption: 'When the model decides nothing more is needed, the loop stops and its answer goes back up through the harness to the person.',
      camera: whole,
    },
    {
      id: 'fold',
      at: 58,
      caption: 'From now on, the lessons draw an agent as just its sphere. Every sphere stands for this whole stack: a harness, its tools, and a model going round its loop.',
      notice: 'The ring still shows its context window, so you can always see how full it is.',
      camera: close,
    },
  ],
};
