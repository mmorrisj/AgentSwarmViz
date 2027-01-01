import type { LessonScript } from './types';
import { view } from './views';

// The camera sits a little further back than usual, so the memory disc below the agents stays in view.
const all = view(0, 0.2, 13);

/** Lesson 7: a shared notebook, and what goes wrong when two agents write the same note. */
export const lesson7: LessonScript = {
  id: 'shared-memory',
  title: 'Lesson 7: Shared memory',
  principle: 'Shared memory lets agents share what they learn without sending it, but only if they do not write over each other.',
  takeaway: 'Shared memory lets agents share without sending messages, but each note needs one owner so that two writes never collide.',
  lab: 'Lab 7, The race. Go to the folder ~/swarm-labkit/labs/07-race and follow its README.',
  duration: 86.5,
  layout: {
    actionLaps: true,
    // A little lower than usual, so the disc's far edge stays clear of the orchestrator's name tag.
    memoryDrop: 3.4,
    agents: [
      { id: 'lead', name: 'orchestrator', position: [0, 0, -3], orchestrator: true, contextBudget: 1000 },
      { id: 'w1', name: 'subagent-1', position: [-4, 0, 2.6], contextBudget: 600 },
      { id: 'w2', name: 'subagent-2', position: [4, 0, 2.6], contextBudget: 600 },
    ],
  },
  events: [
    { t: 1, type: 'agent_spawned', agent: 'lead' },
    { t: 2, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 3, type: 'context_changed', agent: 'lead', delta: 200 },
    { t: 4.5, type: 'agent_spawned', agent: 'w1', parent: 'lead' },
    { t: 5.2, type: 'agent_spawned', agent: 'w2', parent: 'lead' },
    { t: 6.5, type: 'brief_sent', from: 'lead', to: 'w1', tokens: 50, duration: 2 },
    { t: 6.5, type: 'brief_sent', from: 'lead', to: 'w2', tokens: 50, duration: 2 },
    { t: 8.7, type: 'agent_status_changed', agent: 'w1', status: 'working' },
    { t: 8.7, type: 'agent_status_changed', agent: 'w2', status: 'working' },
    { t: 8.7, type: 'agent_status_changed', agent: 'lead', status: 'waiting' },
    // A note is written
    { t: 12, type: 'context_changed', agent: 'w1', delta: 150 },
    { t: 14.5, type: 'memory_write', agent: 'w1', key: 'findings', duration: 1.6 },
    // and read by someone else
    { t: 25.5, type: 'memory_read', agent: 'w2', key: 'findings', tokens: 60, duration: 1.6 },
    { t: 28.5, type: 'context_changed', agent: 'w2', delta: 100 },
    // Two writes to one note
    { t: 36.5, type: 'context_changed', agent: 'w1', delta: 80 },
    { t: 37, type: 'context_changed', agent: 'w2', delta: 80 },
    { t: 39.5, type: 'conflict', agents: ['w1', 'w2'], key: 'plan', duration: 1.8 },
    // One owner per note
    { t: 49, type: 'memory_write', agent: 'w1', key: 'plan', duration: 1.6 },
    { t: 52, type: 'memory_read', agent: 'w2', key: 'plan', tokens: 40, duration: 1.6 },
    { t: 55, type: 'memory_write', agent: 'w2', key: 'tests', duration: 1.6 },
    // The subagents finish; their notes stay
    { t: 60.5, type: 'result_returned', from: 'w1', to: 'lead', tokens: 40, duration: 2.2 },
    { t: 62.9, type: 'agent_finished', agent: 'w1' },
    { t: 63.5, type: 'result_returned', from: 'w2', to: 'lead', tokens: 40, duration: 2.2 },
    { t: 64.7, type: 'context_changed', agent: 'w1', delta: -280 },
    { t: 65.9, type: 'agent_finished', agent: 'w2' },
    { t: 66.1, type: 'agent_status_changed', agent: 'lead', status: 'working' },
    { t: 67.7, type: 'context_changed', agent: 'w2', delta: -330 },
    // The orchestrator reads them later
    { t: 72, type: 'memory_read', agent: 'lead', key: 'findings', tokens: 60, duration: 1.6 },
    { t: 74.5, type: 'memory_read', agent: 'lead', key: 'tests', tokens: 40, duration: 1.6 },
    { t: 77, type: 'context_changed', agent: 'lead', delta: 60 },
    { t: 79.5, type: 'agent_finished', agent: 'lead' },
  ],
  steps: [
    {
      id: 'team',
      at: 0,
      caption: 'An orchestrator has two subagents at work. So far, agents have shared things only by sending them to each other.',
      camera: all,
    },
    {
      id: 'write',
      at: 11,
      caption: 'Subagent-1 learns something the whole team needs, so it writes a note to shared memory: a notebook any agent on the team can read or write.',
      notice: 'The disc is shared memory. Each small shape on it is one note.',
      highlight: ['w1'],
      camera: all,
    },
    {
      id: 'read',
      at: 24,
      caption: 'Subagent-2 reads the note. Nobody had to send it a message, and the orchestrator did not have to pass anything along.',
      notice: "Subagent-2's ring grows when the note arrives. Reading a note is not free.",
      predict: {
        question: 'Next, both subagents write a note with the same name at the same moment. What do you think will happen?',
        options: ['Both notes are kept', 'One of the notes is lost', 'The second one waits its turn'],
        answer: 1,
      },
      highlight: ['w2'],
      camera: all,
    },
    {
      id: 'conflict',
      at: 35.5,
      caption: 'Now both subagents write a new note with the same name at the same moment. The writes collide, and one is lost.',
      notice: 'The clash marks a conflict. The note can no longer be trusted.',
      highlight: ['w1', 'w2'],
      camera: all,
    },
    {
      id: 'owner',
      at: 47,
      caption: 'The fix is a rule: each note has one owner, the only agent allowed to change it. Subagent-1 owns this note and writes it again, while subagent-2 only reads it and keeps a note of its own.',
      highlight: ['w1', 'w2'],
      camera: all,
    },
    {
      id: 'outlive',
      at: 59.5,
      caption: 'Both subagents finish, and their context windows are thrown away. Their notes stay behind in shared memory.',
      camera: all,
    },
    {
      id: 'later',
      at: 70.5,
      caption: 'The orchestrator reads the notes it needs to finish the job. Shared memory outlasts the agents that wrote to it.',
      highlight: ['lead'],
      camera: all,
    },
  ],
};
