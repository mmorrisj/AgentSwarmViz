import type { LessonScript } from './types';
import { STACK_LIFT, view } from './views';

/** The whole stack, up to the person at the top. */
const wide = view(0, 1.2, 20, STACK_LIFT - 0.5);
/** Close on the agent, the gate round it and the tools above. */
const gateCam = view(0, 0.9, 10.5, 0.5);

/**
 * Lesson 10: the harness, not the model, decides which tool calls run. One
 * agent meets the three things a rule can do: allow, refuse, and ask a person.
 */
export const lesson10: LessonScript = {
  id: 'the-gate',
  title: 'Lesson 10: Rules and the gate',
  principle: 'An agent only asks for a tool call; the harness checks it against your rules and decides.',
  takeaway: 'A rule in a prompt is a request the model may miss, while a rule at the gate is checked by the harness on every call.',
  lab: 'Lab 10, Set the gate. Go to the folder ~/swarm-labkit/labs/10-gate and follow its README. Then do the capstone in ~/swarm-labkit/labs/capstone.',
  duration: 112,
  layout: {
    actionLaps: true,
    agents: [{ id: 'main', name: 'main agent', position: [0, 0, 1.6], orchestrator: true, contextBudget: 1000 }],
    harnesses: [
      {
        id: 'assistant',
        label: 'a coding assistant',
        around: ['main'],
        ports: true,
        caller: { kind: 'person', name: 'person' },
        machine: 'this computer: files and shell',
        gate: 'your rules',
        // The rules are the subject here, so the links to the tools it has are left out.
        access: false,
        shelf: [
          { name: 'list files', kind: 'tool' },
          { name: 'delete folder', kind: 'tool' },
          { name: 'compress files', kind: 'tool' },
          { name: 'run command', kind: 'tool' },
        ],
        extent: { min: [-5.4, -2.8], max: [5.4, 6] },
      },
    ],
  },
  events: [
    // The stack again, with its gate
    { t: 0.5, type: 'harness_started', harness: 'assistant' },
    { t: 1.2, type: 'agent_spawned', agent: 'main' },
    { t: 12.5, type: 'request_received', harness: 'assistant', agent: 'main', tokens: 60, duration: 2.2, text: 'The disk is full. Please make some space.' },
    { t: 15, type: 'agent_status_changed', agent: 'main', status: 'working' },
    // Allowed
    { t: 25, type: 'tool_call', agent: 'main', tool: 'list files', gate: 'allowed', tokens: 120, duration: 5 },
    // Refused: the tool never runs, and the reason comes back
    { t: 36, type: 'tool_call', agent: 'main', tool: 'delete folder', gate: 'refused', tokens: 40, duration: 8 },
    { t: 50, type: 'context_changed', agent: 'main', delta: 30 },
    // It finds a safer way, and for that one the rule is: ask. It waits from the question to the answer.
    { t: 58.5, type: 'tool_call', agent: 'main', tool: 'compress files', gate: 'asked', tokens: 60, duration: 14 },
    { t: 59.9, type: 'agent_status_changed', agent: 'main', status: 'waiting' },
    { t: 66.6, type: 'agent_status_changed', agent: 'main', status: 'working' },
    // One allowed tool that could do anything
    { t: 77, type: 'tool_call', agent: 'main', tool: 'run command', gate: 'allowed', tokens: 40, duration: 5 },
    // Done
    { t: 88.5, type: 'answer_sent', harness: 'assistant', agent: 'main', tokens: 50, duration: 2.2, text: 'I compressed the old logs. Half the disk is free, and nothing was deleted.' },
    { t: 91.5, type: 'agent_finished', agent: 'main' },
  ],
  steps: [
    {
      id: 'stack',
      at: 0,
      caption: 'Here is one sphere, opened up into its stack again. This time you can also see the gate: the ring between the agent and its tools.',
      notice: 'Every tool call has to pass through it.',
      camera: wide,
    },
    {
      id: 'asks',
      at: 12,
      caption: 'A person asks for disk space. The model cannot run anything itself: it can only ask for a tool call, and the harness decides.',
      highlight: ['main'],
      camera: wide,
    },
    {
      id: 'allowed',
      at: 22,
      caption: 'The agent asks to list the files. A rule allows that, so the call goes straight through and the tool runs.',
      notice: 'The gate lights where the call passes.',
      predict: {
        question: 'Next, the agent asks to delete the whole logs folder, and a rule forbids it. What do you think will happen?',
        options: ['It runs, and the person is told afterwards', 'The whole job stops', 'The call is stopped, and the agent is told why'],
        answer: 2,
      },
      highlight: ['main'],
      camera: gateCam,
    },
    {
      id: 'refused',
      at: 33,
      caption: 'Next it asks to delete the whole logs folder. A rule forbids that, so the harness stops the call at the gate and the tool never runs.',
      notice: 'The reason goes back to the agent, like a result.',
      highlight: ['main'],
      camera: gateCam,
    },
    {
      id: 'request-or-rule',
      at: 46.5,
      caption: '"Never delete folders", written in a prompt, is a request that the model may miss. The same rule at the gate is checked on every call.',
      highlight: ['main'],
      camera: gateCam,
    },
    {
      id: 'asked',
      at: 56,
      caption: 'So the agent tries a safer way: compress the old logs. For changes like this the rule is to ask first, so the call waits while the person decides.',
      notice: 'Only after the person says yes does the call go on to the tool.',
      highlight: ['main'],
      camera: wide,
    },
    {
      id: 'limits',
      at: 74,
      caption: 'It checks the free space with a shell command, and a rule allows any command. The same open door would let through a command that deletes everything.',
      notice: 'A gate is only as good as its rules.',
      highlight: ['main'],
      camera: gateCam,
    },
    {
      id: 'answer',
      at: 87,
      caption: 'The job is done, and nothing was lost. The refusal did not stop the agent: it told the agent to find another way.',
      highlight: ['main'],
      camera: wide,
    },
    {
      id: 'layers',
      at: 97,
      caption: 'Do not rely on the gate alone. Also run the agent in a sandbox, a closed-off space, and under an account that can only reach what the job needs.',
      notice: 'The sandbox and the account limit what can happen on the machine at the bottom.',
      camera: wide,
    },
  ],
};
