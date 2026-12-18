import type { LessonScript } from './types';
import { view } from './views';

// The peers stand in a level row, so none looks larger than another. Size is kept for the orchestrator.
const all = view(0, 0, 11.5);
const planning = view(-2.25, 0, 9);
const building = view(2.25, 0, 9);

/** Lesson 6: peers with no orchestrator, messages between them, and the baton. */
export const lesson6: LessonScript = {
  id: 'peer-swarms',
  title: 'Lesson 6: Peer swarms and handoffs',
  principle: 'In a swarm, agents are equals that message each other and pass control between them.',
  takeaway: 'In a swarm, peers message each other directly and pass a baton to show who is in charge right now.',
  lab: 'Lab 6, Pass the baton. Go to the folder ~/swarm-labkit/labs/06-baton and follow its README.',
  duration: 82,
  layout: {
    actionLaps: true,
    agents: [
      { id: 'planner', name: 'planner', position: [-4.5, 0, 0], contextBudget: 800 },
      { id: 'coder', name: 'coder', position: [0, 0, 0], contextBudget: 800 },
      { id: 'tester', name: 'tester', position: [4.5, 0, 0], contextBudget: 800 },
    ],
  },
  events: [
    { t: 1, type: 'agent_spawned', agent: 'planner' },
    { t: 2, type: 'agent_spawned', agent: 'coder' },
    { t: 3, type: 'agent_spawned', agent: 'tester' },
    // The baton appears on the planner.
    { t: 10, type: 'handoff', to: 'planner' },
    { t: 11.5, type: 'agent_status_changed', agent: 'planner', status: 'working' },
    { t: 13, type: 'context_changed', agent: 'planner', delta: 180 },
    // Messages
    { t: 19.5, type: 'message_sent', from: 'planner', to: 'coder', tokens: 40, duration: 2.4 },
    { t: 22.5, type: 'message_sent', from: 'coder', to: 'planner', tokens: 20, duration: 2.4 },
    // Handoff to the coder
    { t: 27, type: 'agent_finished', agent: 'planner' },
    { t: 27.5, type: 'handoff', from: 'planner', to: 'coder', duration: 2 },
    { t: 29.7, type: 'agent_status_changed', agent: 'coder', status: 'working' },
    { t: 31, type: 'context_changed', agent: 'coder', delta: 200 },
    // A question and an answer
    { t: 37, type: 'message_sent', from: 'coder', to: 'tester', tokens: 30, duration: 2.2 },
    { t: 39.4, type: 'agent_status_changed', agent: 'tester', status: 'working' },
    { t: 41, type: 'message_sent', from: 'tester', to: 'coder', tokens: 40, duration: 2.2 },
    { t: 43.4, type: 'agent_status_changed', agent: 'tester', status: 'idle' },
    { t: 44.5, type: 'context_changed', agent: 'coder', delta: 120 },
    // Handoff to the tester
    { t: 49, type: 'agent_status_changed', agent: 'coder', status: 'idle' },
    { t: 49.2, type: 'handoff', from: 'coder', to: 'tester', duration: 2 },
    { t: 51.4, type: 'agent_status_changed', agent: 'tester', status: 'working' },
    { t: 52.5, type: 'context_changed', agent: 'tester', delta: 220 },
    // A problem: the baton goes back, with a message saying why.
    { t: 57.5, type: 'message_sent', from: 'tester', to: 'coder', tokens: 50, duration: 2 },
    { t: 59.8, type: 'agent_status_changed', agent: 'tester', status: 'idle' },
    { t: 60, type: 'handoff', from: 'tester', to: 'coder', duration: 2 },
    { t: 62.2, type: 'agent_status_changed', agent: 'coder', status: 'working' },
    { t: 63.5, type: 'context_changed', agent: 'coder', delta: 100 },
    { t: 66, type: 'agent_finished', agent: 'coder' },
    { t: 66.3, type: 'handoff', from: 'coder', to: 'tester', duration: 2 },
    { t: 68.5, type: 'agent_status_changed', agent: 'tester', status: 'working' },
    { t: 71, type: 'context_changed', agent: 'tester', delta: 80 },
    { t: 75, type: 'agent_finished', agent: 'tester' },
  ],
  steps: [
    {
      id: 'peers',
      at: 0,
      caption: 'This group is a swarm: it has no orchestrator. The three agents are peers, which means equals, and each has its own context window.',
      notice: 'No sphere is drawn larger than the others, and no lines join them.',
      camera: all,
    },
    {
      id: 'baton',
      at: 9,
      caption: 'The halo is the baton. It marks the one agent that is in charge of the job right now.',
      highlight: ['planner'],
      camera: all,
    },
    {
      id: 'message',
      at: 18,
      caption: 'Peers talk by sending messages, drawn as round packets on a curved path. Unlike a brief, a message is not an order from above, and either peer can send one.',
      notice: "Each message lands in the other agent's context window, so its ring grows.",
      camera: all,
    },
    {
      id: 'handoff',
      at: 26,
      caption: 'The planner has finished its part, so it hands the baton to the coder. This is a handoff: control of the job moves to another agent.',
      notice: "Only the baton moves. The planner's context window stays behind, so the coder knows only what it was sent.",
      highlight: ['planner', 'coder'],
      camera: planning,
    },
    {
      id: 'ask',
      at: 36,
      caption: 'The coder asks the tester a question and gets an answer straight back. No agent in the middle has to pass it along.',
      notice: 'The baton stays with the coder. Answering a question does not put the tester in charge.',
      highlight: ['coder', 'tester'],
      camera: building,
    },
    {
      id: 'test',
      at: 48,
      caption: 'The coder hands the baton to the tester, who checks the work.',
      highlight: ['coder', 'tester'],
      camera: building,
    },
    {
      id: 'problem',
      at: 56,
      caption: 'The tester finds a problem. It sends a message saying what is wrong and hands the baton back to the coder.',
      highlight: ['coder', 'tester'],
      camera: building,
    },
    {
      id: 'fix',
      at: 62,
      caption: 'The coder fixes the problem and returns the baton to the tester.',
      notice: 'The baton can go back and forth. Nothing fixes the order in advance.',
      highlight: ['coder', 'tester'],
      camera: building,
    },
    {
      id: 'end',
      at: 70,
      caption: 'The tester finishes the job while holding the baton. In a swarm no one is in charge all the way through, so the baton is how you tell who is responsible now.',
      camera: all,
    },
  ],
};
