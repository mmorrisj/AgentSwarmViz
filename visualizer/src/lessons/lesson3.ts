import type { LessonScript } from './types';
import { view } from './views';

const lead = view(0, -1, 7.5);
const left = view(-2.1, 0.5, 10);
/** Both subagents, so the first one is not half hidden behind the legend. */
const pair = view(0, 0.5, 10.5);
const all = view(0, 0.5, 12.5);

/** Lesson 3: what crosses between context windows, and what does not. */
export const lesson3: LessonScript = {
  id: 'context-isolation',
  title: 'Lesson 3: Context isolation',
  principle: 'Each agent has its own context window, and nothing is shared unless it is sent.',
  takeaway: 'Each agent has its own context window: only the brief is sent in, and only the result is sent out.',
  lab: 'Lab 3, Return the summary. Go to the folder ~/swarm-labkit/labs/03-summary and follow its README.',
  duration: 89.5,
  layout: {
    actionLaps: true,
    agents: [
      { id: 'lead', name: 'orchestrator', position: [0, 0, -1], orchestrator: true, contextBudget: 1000 },
      { id: 'first', name: 'subagent-1', position: [-4.2, 0, 2], contextBudget: 500 },
      { id: 'second', name: 'subagent-2', position: [4.2, 0, 2], contextBudget: 500 },
    ],
  },
  events: [
    { t: 1, type: 'agent_spawned', agent: 'lead' },
    { t: 2.2, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 4, type: 'context_changed', agent: 'lead', delta: 450 },
    // The first subagent
    { t: 10.5, type: 'agent_spawned', agent: 'first', parent: 'lead' },
    { t: 18.5, type: 'brief_sent', from: 'lead', to: 'first', tokens: 60, duration: 3 },
    { t: 21.7, type: 'agent_status_changed', agent: 'first', status: 'working' },
    { t: 21.7, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 26.5, type: 'tool_call', agent: 'first', tool: 'read files', tokens: 120, duration: 1.6 },
    { t: 29.5, type: 'tool_call', agent: 'first', tool: 'read files', tokens: 130, duration: 1.6 },
    { t: 33, type: 'context_changed', agent: 'first', delta: 120 },
    { t: 42.5, type: 'result_returned', from: 'first', to: 'lead', tokens: 40, rawTokens: 370, duration: 3.5 },
    { t: 54.5, type: 'agent_finished', agent: 'first' },
    { t: 55, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 57, type: 'context_changed', agent: 'first', delta: -430 },
    // The second subagent
    { t: 65.5, type: 'agent_spawned', agent: 'second', parent: 'lead' },
    { t: 68, type: 'brief_sent', from: 'lead', to: 'second', tokens: 60, duration: 2.4 },
    { t: 70.6, type: 'agent_status_changed', agent: 'second', status: 'working' },
    { t: 70.6, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    { t: 72, type: 'context_changed', agent: 'second', delta: 200 },
    { t: 74.5, type: 'result_returned', from: 'second', to: 'lead', tokens: 40, rawTokens: 200, duration: 3 },
    { t: 77.7, type: 'agent_finished', agent: 'second' },
    { t: 78, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 81.5, type: 'context_changed', agent: 'second', delta: -260 },
    { t: 84, type: 'agent_finished', agent: 'lead' },
  ],
  steps: [
    {
      id: 'lead',
      at: 0,
      caption: 'The orchestrator has been working for a while. Its context window holds everything it has read so far.',
      camera: lead,
    },
    {
      id: 'empty',
      at: 9,
      caption: "The orchestrator starts a subagent. The subagent's ring is empty, because it sees nothing of what the orchestrator knows.",
      notice: 'Two agents, two separate rings.',
      highlight: ['lead', 'first'],
      camera: left,
    },
    {
      id: 'brief',
      at: 17,
      caption: "Only the brief crosses over. It is now the one thing in the subagent's context window.",
      highlight: ['lead', 'first'],
      camera: left,
    },
    {
      id: 'private',
      at: 25,
      caption: "The subagent uses a tool to read files, and its ring fills up. The orchestrator's ring does not move, because none of this reaches it.",
      notice: 'A tool is something an agent can use to act, such as reading a file. It is drawn as a small angular shape.',
      highlight: ['first'],
      camera: left,
    },
    {
      id: 'summary',
      at: 41,
      caption: 'Before it reports back, the subagent boils its work down to a short summary. The block shrinks on the way, because only the summary is sent.',
      notice: "See how little the orchestrator's ring grows when the summary lands.",
      predict: {
        question: 'Only a summary went back. What do you think happens to everything else the subagent read?',
        options: ['It is kept for the next subagent', 'It goes to the orchestrator later', 'It is thrown away'],
        answer: 2,
      },
      highlight: ['lead', 'first'],
      camera: left,
    },
    {
      id: 'discard',
      at: 53.5,
      caption: 'The subagent is done, and its context window is thrown away. The orchestrator keeps only the short summary.',
      notice: 'The meter does not go down. Those tokens were still used and paid for.',
      highlight: ['lead', 'first'],
      camera: left,
    },
    {
      id: 'second',
      at: 64.5,
      caption: "A second subagent also starts empty. It knows nothing about the first subagent's work unless its brief says so.",
      highlight: ['lead', 'second'],
      camera: pair,
    },
    {
      id: 'end',
      at: 80.5,
      caption: "The second subagent's context window is thrown away too. The orchestrator finishes holding two short summaries, not everything the subagents read.",
      camera: all,
    },
  ],
};
