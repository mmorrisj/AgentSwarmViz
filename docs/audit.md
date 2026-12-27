# Design audit

Milestone 11 asks for every design principle to be checked against every
lesson and lab. This is that check: what was looked at, how, what was found
and fixed, and what is still imperfect.

## How each principle was checked

| # | Principle | How it was checked |
|---|---|---|
| 1 | One concept, one encoding | Read the events each lesson script and each lab script uses, and compared them. Tests fix which forms each lesson may introduce. |
| 2 | Position carries meaning | Lessons: read each authored layout. Lab runs: tests that an agent never moves once placed. |
| 3 | Motion means something happened | Read every per-frame animation in `scene/` (there are three files with any). Test: every step has an event in it. |
| 4 | One new idea per lesson | Tests: one-sentence principle and takeaway; each lesson adds only the forms named for it. |
| 5 | Slow enough to follow | Tests: every step is on screen at least 6 seconds, and long enough to read its words at 180 a minute. Read the shortest travel times. |
| 6 | Never colour alone | Simulated the style tile for three kinds of colour blindness and looked at each. A test keeps the palette hues apart. |
| 7 | Caption and scene agree | Tests: one or two sentences per caption; no caption says something has arrived while it is still travelling. Viewed frames. |
| 8 | The lab uses the same pictures | Lab runs are drawn by the same components as lessons, from the same kinds of event. One shared contract file is read by both the kit's tests and the viewer's tests. |

"Tests" means the 315 viewer tests and 73 lab kit tests, which run on every
change. "Viewed" means a frame was rendered in a browser and looked at during
this milestone or the milestone that built the lesson; pictures are in
`docs/screenshots/`.

## Result by lesson and lab

A tick means the principle holds with nothing to add. A number points to a
note below.

| | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Lesson 0: Reading the picture | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | n/a |
| Introduction: Harness, orchestrator and subagent | [m] | ✓ | ✓ | [m] | ✓ | ✓ | ✓ | n/a |
| Lesson 1: Why subagents | ✓ | ✓ | ✓ | ✓ | ✓ | [e] | ✓ | ✓ |
| Lesson 2: The brief | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Lesson 3: Context isolation | ✓ | ✓ | ✓ | [h] | ✓ | ✓ | ✓ | ✓ |
| Lesson 4: Fan-out and fan-in | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | [g] | ✓ |
| Lesson 5: Pipeline or orchestrator | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | fixed [a] |
| Lesson 6: Peer swarms and handoffs | ✓ | ✓ | ✓ | [h] | ✓ | [f] | ✓ | [i] |
| Lesson 7: Shared memory | ✓ | fixed [c] | ✓ | [h] | ✓ | ✓ | ✓ | ✓ |
| Lesson 8: Failure and verification | ✓ | ✓ | ✓ | [h] | ✓ | ✓ | ✓ | ✓ |
| Lesson 9: Cost, and when not to | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Lesson 10: Rules and the gate | ✓ | ✓ | ✓ | [n] | ✓ | ✓ | ✓ | n/a |
| Lab 1: Overflow | ✓ | ✓ | ✓ | ✓ | [d] | [e] | ✓ | ✓ |
| Lab 2: Write the brief | ✓ | ✓ | ✓ | ✓ | [d] | ✓ | ✓ | ✓ |
| Lab 3: Return the summary | ✓ | ✓ | ✓ | ✓ | [d] | [e] | ✓ | ✓ |
| Lab 4: Serial versus parallel | ✓ | ✓ | ✓ | ✓ | [d] | ✓ | ✓ | ✓ |
| Lab 5: Rewire the shape | fixed [a] | ✓ | ✓ | ✓ | [d] | ✓ | ✓ | fixed [a] |
| Lab 6: Pass the baton | ✓ | ✓ | ✓ | ✓ | [d] | [f] | ✓ | [i] |
| Lab 7: The race | [j] | fixed [b] | ✓ | ✓ | [d] | ✓ | ✓ | ✓ |
| Lab 8: Break it, then fix it | ✓ | ✓ | ✓ | ✓ | [d] | ✓ | ✓ | ✓ |
| Lab 9: Count the cost | ✓ | ✓ | ✓ | ✓ | [d] | ✓ | ✓ | [k] |
| Lab 10: Set the gate | ✓ | ✓ | ✓ | ✓ | [d] | ✓ | ✓ | ✓ |
| Capstone | ✓ | [l] | ✓ | ✓ | [d] | ✓ | ✓ | ✓ |

## Found and fixed in this milestone

**[a] Lab 5's pipeline did not use the lesson's picture.** Lesson 5 draws a
pipeline stage passing its work on as a *result* (a block). `swarm run`
recorded the same thing as a *message between peers* (a round packet on an
arc), a form learners do not meet until lesson 6. The kit now records a
result, so the lab and the lesson match. This also applies to capstone plans
that use a pipeline.

**[b] In lab 7 the memory disc sat across the ring of subagents.** Lab runs
now place it lower, in front of the ring.

**[c] In lesson 7 the far edge of the memory disc ran under the
orchestrator's name tag.** The disc now sits slightly lower in that lesson.

**The frozen "working" swirl looked like a cross.** With reduced motion on,
the state animations are drawn at one fixed moment. At the moment first
chosen the swirl was edge-on. It is now drawn turned, so it still looks like
the legend's picture.

**The viewer used most of a processor core while paused.** It redrew the
scene sixty times a second whether or not anything had changed. It now draws
only when something changes while paused: 66 to 79 percent of a core before,
about 2 percent after, measured with software rendering.

## Notes on what remains

**[d] Lab runs go by faster than lessons (principle 5).** A lesson step
stays up for at least six seconds. A lab run has one step per event, between
1.2 and 3 seconds apart, so captions change quickly while it plays. Nothing
travels faster than in a lesson, and the learner can pause, step with the
arrow keys or halve the speed. It is the price of showing a real run as it
happens. The instructor guide tells instructors to expect the question.

**[e] Amber and red look alike to red-green colour-blind viewers
(principle 6).** In the simulations for protanopia and deuteranopia, the
"nearly full" ring and the "overflowing" ring are the same olive yellow. They
are still told apart without colour: an overflowing ring has dashes spilling
outside it, and the agent gets a warning triangle. So the principle holds,
but only through shape. Pictures: `docs/screenshots/m11-colour-*.jpg`.

**[f] The baton and a nearly full ring are both yellow-orange.** They differ
in shape (a tilted loop with rays, against an arc on the ring), and that is
what tells them apart in every simulation.

**[g] Under reduced motion, a few captions still use words of movement.**
Lesson 4's callout says four documents "leave together". With reduced motion
they fade out at one end and in at the other, together. The meaning holds;
the verb is slightly off. Captions are not rewritten per mode.

**[h] Four lessons introduce two forms each (principle 4).** Lesson 3 adds
summarising and tool calls, 6 adds the message and the baton, 7 adds shared
memory and the conflict, 8 adds failure and retry. Each pair serves the
lesson's one idea and tests pin them, but they are two new pictures in one
sitting. Instructors should use the legend to recap in these four.

**[i] Lab 6 can have two or three batons, and the viewer draws one.** One
baton is what the picture means, so the viewer shows the latest handoff. The
script's printed summary ("Most batons at one moment: 2") is where learners
see the fault. This is a real gap between terminal and picture, left as it is
because drawing several batons would give the form a second meaning.

**[j] In lab 7's race run, the lead ends in the error state.** In lesson 7
nobody goes into error after a conflict. The lab marks the lead because the
notes it reads are damaged. It is the same form with the same meaning
("something went wrong for this agent"), used one more time than the lesson
shows.

**[k] Lesson 9 shows tool calls and lab 9 does not.** In the lab the agents
read files directly, which fills the ring the same way without the tool
shape. Nothing is contradicted; one picture from the lesson is absent.

**[l] Team layouts in lab runs are placed by rule, not by hand
(principle 2).** Agents never move once placed and left stays left. Two
cases are imperfect: several agents with no parent that each have subagents
can overlap, and an odd number of subagents sits one slot off-centre. No
shipped lab reaches the first. Teams much larger than the labs use were not
tried.

**[m] The introduction maps the harness onto orchestrators and subagents.**
Added after milestone 11. Learners know the agent loop and the harness from
earlier in the class, so the lesson recalls them as a stack (a harness ring
with its screen and its caller above, linked down to the agent it calls, a
tool ring with tools and skills branching from it, the agents on the floor) and spends its time on the mapping: a subagent's caller is its
orchestrator, its request is the brief and its answer is the result. Short
tags pinned to agents name those roles while they happen. Two subagents run
their loops side by side, and every call to a tool on the ring is drawn as a
round trip (up, run, result back down), so learners see the loop as a back
and forth rather than as a lap alone. Each step has a view of its own
subject (the loop, the floor, the screen), and a soft scrim behind the
caption keeps the tall stack from crossing its words. A dashed ring under
the agents is the machine the harness runs on; a running tool reaches down
to it. It is explained in the legend's harness entry rather than as a form
of its own, so the legend does not grow. The stack's parts
(harness, tool layer, skill card, loop track, lit "allowed tools") are drawn
only here; tool calls, briefs and results keep the pictures they have
everywhere else. Principle 4 is stretched: the legend gains five forms in
one lesson, but four of them recall ideas learners already have, and the one
new idea is the mapping. When a harness stops, its stack and team fade while
the tokens they used stay on the meter; when it folds at the end, the stack
fades and the agents stay. These forms are not on the style tile, whose
single view cannot hold a stack. The lesson has no lab; it points at the lab
scripts as examples of a harness.

**[m] Laps before actions.** Every lesson after the introduction sets
`actionLaps` (lesson 0 does not, because it comes before the loop is shown),
and so draws one lap of the agent loop before each thing an agent
does or takes in: a tool call, a brief, a result, a message, a handoff, or
its context growing. The laps are worked out from those events, not written
in the script, so the lap keeps one meaning ("a turn of the loop that ends
in this action") and motion still means something happened. The swirl
inside the sphere keeps meaning "working". Actions close together share a
lap, and a script that writes its own turns keeps them. Lab runs get the same
laps from the same events (their layout sets `actionLaps` too), so the labs
show the same pictures as the lessons.

**[n] Lesson 10 adds three forms (principle 4).** The gate, "asked first" and
"refused" are the parts of one idea: the harness decides on each call. Added
after milestone 11. Each outcome has its own sign as well as its own colour,
but the lesson was not part of the colour-blindness simulation. Lab 10 uses
the gate and "refused", but not "asked first".

## Modes

- **Low-effects mode.** Every screenshot in this audit was taken in it, on
  software rendering with no GPU. All forms and labels are legible. Lessons 4
  and 7, the two measured, played at 60 and 40 frames a second there.
- **Reduced motion.** Follows the system setting, or `?motion=reduce` in the
  address. Packets fade from one end of their path to the other, the baton
  and new agents simply appear in place, and the camera holds one view with
  every agent in it. A test checks, across all twelve lessons, that nothing is
  ever drawn part of the way through a move and that nothing which carries
  meaning (who exists, what each holds, the cost) changes. Viewed in lessons
  2, 4, 6 and 7.

## Not checked

- **No real learner or class has used any of this.** The labs were walked
  through by a first-time reader given only the kit; the fixes that came out
  of the last walk-through were tested but not walked again.
- **Tested in a Rocky Linux 9 container image**, as a normal user with the
  network off, not on a full Rocky 9 machine. SSH port forwarding and
  `firewall-cmd` are documented but were not exercised.
- **Colour blindness was simulated**, with the Machado, Oliveira and Fernandes
  (2009) model at full severity. No colour-blind person has looked at it.
- **Performance was measured on software rendering only.** A machine with a
  GPU will do better; a very old integrated one was not tried.
- **Screen readers were not tested.** Captions and controls are real text
  and buttons, but the 3D scene itself has no spoken description.
- The viewer ships as one 1.4 MB script (about 400 kB compressed). It loads
  from the lab machine itself, so this was left alone.
