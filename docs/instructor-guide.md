# Instructor guide

This guide is for the person teaching the module. It covers how to prepare,
how long each part takes, the answer to every predict question, and the
mistakes learners most often make.

The module has twelve short lessons (lesson 0, an introduction, then lessons
1 to 10), ten labs and a capstone. Each
lesson is a narrated 3D animation in the viewer. Each lab is done in the
terminal and watched live in the same viewer, drawn with the same pictures.

## Before the class

1. Build the lab kit on a development machine (Node 20 or newer needed here
   only): `cd labkit && ./build.sh`. This writes
   `labkit/dist/swarm-labkit.tar.gz`.
2. Copy that one file to every learner's home folder on their Rocky Linux 9
   machine, and give each learner a copy of
   [learner-setup.md](learner-setup.md), printed or on screen. They install
   the kit themselves by following it. It needs no internet and no root.
3. Decide how learners will see the viewer. If their browser runs on the lab
   machine, nothing more is needed. If it runs on their own laptop, they use
   SSH port forwarding (in the learner guide). Only if that is impossible does
   an administrator need to open port 8000 (`labkit/README.md`, "Option 2").
4. The labs edit files with `vi`. Lab 2, the first lab that edits a file,
   has a short box on using it, and the learner setup guide has a table of
   the keys. If your learners have never used vi, spend five minutes on it
   before lab 2: open a file, press `i`, type, press `Esc`, type `:wq`.
5. Do lab 1 yourself on one learner machine, start to finish, with the viewer
   open. It takes about fifteen minutes and proves the whole chain works.

Optional: every lab has a coded companion, a Jupyter notebook in
`~/swarm-labkit/notebooks`. They need Jupyter installed from your package
mirror (`notebooks/README.md` has the command). Allow ten to fifteen minutes
for each, after its lab, or set them as homework. The capstone notebook
starts from a team with a deliberate mistake for the learner to find.

## Timings

The lesson animations run about 75 seconds to two minutes each. The times below allow for
stepping through with the arrow keys, reading each caption aloud and a short
discussion. The lab times are estimates from walk-throughs by a first-time
reader, not measurements from a real class, so treat them as a starting
point.

| Part | Lesson | Lab | Notes |
|---|---|---|---|
| Setup | | 15 min | Install, sample run, find the viewer. |
| 0. Reading the picture | 10 min | none | Go slowly. Every later lesson relies on it. |
| Introduction: Harness, orchestrator and subagent | 12 min | none | Hand out the mapping table below. Pause on the fold: every later sphere stands for this stack. |
| 1. Why subagents | 8 min | 20 min | First lab, so allow time for the viewer routine. |
| 2. The brief | 8 min | 25 min | First file edit. |
| 3. Context isolation | 8 min | 20 min | |
| 4. Fan-out and fan-in | 8 min | 20 min | |
| 5. Pipeline or orchestrator | 10 min | 30 min | First JSON edit. Expect comma mistakes. |
| 6. Peer swarms and handoffs | 10 min | 25 min | |
| 7. Shared memory | 8 min | 25 min | |
| 8. Failure and verification | 10 min | 40 min | The longest lab: a loop written by hand. |
| 9. Cost, and when not to | 8 min | 20 min | |
| 10. Rules and the gate | 10 min | 25 min | The rule that seems to work, and does not, is the point. |
| Capstone | | 50 min | Plus two minutes per learner if they present. |

In total, about two hours of lessons and five hours of
labs. It fits two half days: lesson 0, the introduction and lessons 1 to 4
with their labs, then 5 to 10 and the capstone.

## How to run a lesson

- Open the lesson from the landing page. Press the right arrow key to play one
  step. It stops at the end of the step, which leaves time to read the caption
  aloud and talk. Press it again for the next step, or press the space bar to
  let the lesson play on.
- Each step dims everything it is not about. If learners look lost, point at
  what is still bright.
- The **legend** in the corner lists only the forms shown so far. Use it as
  the recap: "what does a ring mean? what does a block going up mean?"
- Each lesson stops once to ask what will happen next. Let the class argue for
  an answer before you choose one: choosing plays the next step, which shows
  what happens. The answers are [below](#questions-in-the-lessons).
- End on the takeaway card, then send learners to the lab named on it.
- On a slow machine, tick **Low-effects mode**. The viewer also switches by
  itself if it runs slowly for a few seconds. Nothing that carries meaning is
  lost.
- If a learner's device asks for reduced motion, packets fade from one end of
  their path to the other and the view stays still. You can force this with
  `?motion=reduce` in the address to see what they see.

## Teaching the introduction

The introduction comes straight after lesson 0. Learners already know the
agent loop and the harness from earlier in the class; this lesson maps those
ideas onto orchestrators and subagents. It draws the harness as two rings
floating over the agents: its caller at the very top, then the harness ring
with the caller's screen at its centre, then the tool ring, with each tool
and skill branching out from it on a short spoke, the agents on the
floor, and under them a dashed ring for the machine the harness runs on
(the learner's computer, or the server a program runs on). Each tool drops
a faint line down to the machine; skills do not, because a skill is only
instructions. If learners ask where the terminal is: it is the screen in
the harness ring, because the harness program draws it. Lines show the route through the layers: from the caller to its
screen, and from there down to the agent it talks to (drawn like the line
from an orchestrator to its subagent). The request travels that route down
and the answer comes back up it. Faint dashed links reach up from each agent
to the tools it may use; a subagent's links brighten as it appears. A dashed
track with a marker going round an agent is one turn of its loop. A call to
a tool is a round trip: a small shape travels up the beam to the tool, the
tool swells while the harness runs it and reaches down to the machine,
which does the work, and the result comes back down into the agent's
context window. The view moves with the story: close on the
agent and the tool ring for the loop, down on the floor for briefs and
results, up on the caller and its screen for the answer. The
screen shows what the caller sees, as rows of short bars that stand for
words: the request typed out in the caller's colour, then the answer
streaming in in the agents' blue, older rows scrolling back. Point out that nothing
the subagent does ever appears on that screen.

The one idea: **a subagent runs the same agent loop, in the same harness,
and its caller is the orchestrator.** The lesson pins short tags to the
agents to make this visible: the orchestrator is "their caller" while each
brief arrives where a person's request would, and each subagent's result is
"its answer". The orchestrator starts two subagents, a searcher and a tester,
and both run their own loop at the same time, each with its own tool calls
going up and results coming back. When they appear, the tools each may use
light up: the searcher may only read files, the tester may also run tests,
and "start subagent" stays dark for both, because subagents cannot start
their own.

Hand out this table, or put it on the board, and walk through it after the
lesson:

| Harness concept | Orchestrator (main agent) | Subagent |
|---|---|---|
| Caller | A person, or a trigger such as a schedule | The orchestrator that started it |
| Request in | The person's request | The orchestrator's brief |
| Agent loop | Its own loop | Its own loop |
| Context window | The whole conversation so far | Starts with the brief and nothing else |
| Tools | Everything the harness offers | The same tools or fewer; usually not "start subagent" |
| Skills | Any it needs | Only those it is allowed |
| Answer out | Back to the person | Its result, back to the orchestrator |

The lesson also shows where an orchestrator lives. Connect each to something
the class can recognise. The examples below are current at the time of
writing; products change, so check them before you teach.

| Where | In the lesson | Examples to give |
|---|---|---|
| A tool you use | The main agent in a coding assistant starts a subagent with a tool. | A coding assistant such as Claude Code: the agent you talk to can start subagents with a built-in tool. Subagents get the same tools, or fewer, and cannot start subagents themselves. |
| Set up in that tool | Described in the guide only: subagents defined in advance, each with its own allowed tools. | Subagent definitions saved with a project, each with a name, a job, instructions and allowed tools (in Claude Code, files in `.claude/agents/`). |
| Your own program, started by a trigger | A program started by a nightly schedule builds a team, runs it and stops. | A script or an agent SDK program, run by a schedule (cron) or a CI job when code is pushed. In this course, the lab scripts such as `team.sh`. |

Questions to ask after it:

- "In lab 1, which program was the harness?" (`team.sh`, and the `swarm`
  command it called.)
- "If nobody is watching a triggered run, how would you know it went wrong?"
  This sets up lesson 8.
- "Which of the three does your own work use today?"

## Teaching lesson 10: the gate

The lesson opens one sphere back up into the stack from the introduction and
adds one thing: a double ring between the agent and its tools. Every tool call
has to pass it.

The one idea: **the model only asks for a tool call, and the harness decides.**
One small job (the disk is full) meets each thing a rule can do:

| The rule says | In the lesson | What you see |
|---|---|---|
| Allow | List the files | The gate lights white and the call carries on. |
| Refuse | Delete the logs folder | A no-entry sign. The tool never runs, and a red block takes the reason back to the agent. |
| Ask first | Compress the old logs | A question mark. The call waits while the question goes to the person, and a check mark comes back. |

Points worth drawing out:

- **A refusal is information, not a crash.** The reason goes into the agent's
  context window like any result, and the agent finds a safer way.
- **A prompt asks and a gate enforces.** Ask the class where they would put
  "never delete folders", and why. Both is a good answer: the prompt saves a
  wasted try, and the gate makes sure.
- **The person can also say no.** The lesson shows only a yes. A no works like
  a refusal: the call stops at the gate and the agent is told.
- **The gate is not enough alone.** In step 7 a rule allows any shell command,
  so the gate would let a harmful one through too. A sandbox and an account
  with few rights limit the damage when a rule is too loose.

If learners ask how this differs from the "allowed tools" in the introduction:
that list says which tools an agent has at all. The gate checks each call it
makes with them.

## How every lab works

Every lab has the same five parts: **Predict**, **Do and watch**,
**Explain**, **Check your work**, and **What to take away**. Hold learners to
the predict step. Writing a guess first is what makes the surprise land.

`./check.sh` in each lab folder says what is done and what is left, and for
each unfinished step what to do next. Send stuck learners there first.

The check accepts any prediction of at least four of the learner's own
words. It does not mark predictions right or wrong, and neither should you: a
wrong guess that is then corrected teaches more than a right one.

## Answers to the predict questions

### Questions in the lessons

Each is asked at the end of the step shown, and the next step gives the
answer. Nothing is marked or saved.

| Lesson | Step | What the question asks | What happens |
|---|---|---|---|
| 0 | 4 | What happens to the subagent's ring when it gets written instructions? | It starts to fill. |
| Introduction | 5 | What goes back to the orchestrator? | Only the results, not what the subagents read. |
| 1 | 2 | One long report is still to come. What will happen? | The ring overflows, and the job goes wrong. |
| 2 | 3 | What will the subagent do with a one-line brief? | It guesses, and works for a long time. |
| 3 | 5 | What happens to everything else the subagent read? | It is thrown away. |
| 4 | 4 | Three of four results are in. What will the orchestrator do? | It waits for the last one. |
| 5 | 4 | Where will the subagent's result go? | Back to the orchestrator, not on to a next stage. |
| 6 | 4 | How does the coder get an answer from the tester? | It asks directly, and keeps the baton. |
| 7 | 3 | What happens when two agents write the same note at once? | One of the notes is lost. |
| 8 | 3 | A subagent says it is done. Is its result sure to be right? | No: a mistake may not show. |
| 9 | 4 | What must a second subagent do before it can check the fix? | Read the same file again. |
| 10 | 3 | What happens when the agent asks for something a rule forbids? | The call is stopped, and the agent is told why. |

### Lab 1: Overflow

*Five files of 300 words, one agent with a budget of 1,000. What happens when
one agent reads all five?*

It has to hold 1,500 words in room for 1,000. It forgets the first 500 words
it read, and with them three of the errors, so it answers 4 errors when the
true answer is 7. The team gets 7: each subagent holds one file, and the lead
holds only five short answers.

Typical wrong guesses: "it stops with an error message" or "it refuses". The
point to draw out is that it carries on and gives a confident wrong answer.

### Lab 2: Write the brief

*The subagent gets only one vague sentence. What will it send back?*

It guesses. It guesses which file (and picks the wrong one,
`data/draft-notes.txt`), guesses what to do with it, and writes a few
sentences instead of the number the lead needed. With a good brief it answers
`85`, the number of words in `data/meeting-notes.txt`.

### Lab 3: Return the summary

*The lead has a budget of 1,000 words and the report is about 8,000. What
happens if the whole report is sent back?*

The lead ends up holding 8,018 words, 7,018 over its budget, goes into error
and cannot finish. With the one-line summary it holds 13 words. The worker
held about 8,030 words both times and was fine, because its budget is 10,000.

### Lab 4: Serial versus parallel

*Three workers take four seconds each. How long one after another, and how
long at the same time?*

About 12 seconds one after another, and about 4 seconds at the same time.
Both measured times are a second or so more, because starting the agents
takes a moment. Learners who answer "12 and 12" have missed that the workers
do not wait for each other.

### Lab 5: Rewire the shape

*The log has 491 words. How many words reach the third agent?*

15. The first agent reads all 491 and passes on 54 (the error lines). The
second passes on 15 (the counts). Most learners guess far too high. That gap
is the lesson: in a pipeline each agent sees only what the one before it
passed on.

With an orchestrator the lead ends up holding 80 words, because every result
passes through it.

### Lab 6: Pass the baton

*Two peers each believe they hold the baton and both do "the next step". What
happens to the six steps?*

Some steps are done twice and some are never done. In the lab, steps 2 and 4
are done twice and steps 3 and 5 are never done, and nothing prints an error.

### Lab 7: The race

*Two workers each add five lines to one file at the same time, each line in
two parts. How many of the ten come out whole?*

Fewer than ten, and it varies from run to run. Four test runs gave 8, 8, 8
and 2.
Do not promise a number. If a learner gets a different count from their
neighbour, that is worth pointing out: a race gives different damage each
time, which is what makes it hard to find. With the lock, all ten are whole
every time.

### Lab 8: Break it, then fix it

*A worker reports that it has finished and sends back a number. Does that
tell you the number is right?*

No. "Finished" only means the worker did not notice a problem. In the lab the
worker finishes happily on its third try with 830, and the right total is
1,200. The retry loop accepts 830. Only the checker catches it.

### Lab 9: Count the cost

*Small job, large job, every agent holds 1,000 words. One agent or a team?*

Small job: one agent. Both ways get the right answer, for 120 tokens alone
against 268 with a team. Large job: a team. One agent uses 1,500 tokens and
gets the answer wrong, because the job does not fit. The team uses 1,570 and
gets it right.

Watch for the learner who writes "team" for both because "teams are better".
The explain step is aimed at them.

### Lab 10: Set the gate

*The agent misses "Never delete a folder" in its prompt, but a rule refuses
every use of the `delete-folder` tool. Are the logs safe?*

No. The rule works, and the call stops at the gate. Then the agent tries its
`run-command` tool with `rm -r logs`, which no rule speaks about, and the logs
are gone again. They are only safe once the rules allow what the job needs
and refuse everything else.

Typical wrong guess: "yes, because it cannot delete folders any more". The
point to draw out is that a rule covers one door, not what is behind it. Ask
what else could remove the logs if only `rm` were refused (`mv`, an empty file
written over them, a small program).

The agent is not trying to get round the rule. It was told one tool was
refused and looked for another way to do its job, which is what makes a
refusal useful in the last run.

### Capstone

*Which shape suits this job, and why?*

A pipeline is the expected answer: the steps are known in advance (find the
late orders, add up their items, write the report) and nothing found along
the way changes what comes next. An orchestrator also works and passes the
check. Accept it if the learner can say what it costs them: every result
passes through the lead, so the lead needs the budget for it.

There is no single right plan. A good one has agents named for what they do,
budgets a little above what each agent is given, briefs that say the goal,
the input and what to send back, and a verify step that uses
`tools/check-report.sh`.

## Common mistakes

### In every lab

| What you see | What happened | What to say |
|---|---|---|
| `swarm: command not found` | The learner skipped the "one more step" that `install.sh` printed, or opened a new terminal before doing it. | Run the two lines again; they are in the learner setup guide. |
| The viewer shows nothing for the run | The page is not on **Watch your current run live**, or `swarm serve` was stopped. | Check the first terminal is still running `swarm serve`, then choose the run under **My runs**. |
| `Port 8000 is already in use` | `swarm serve` is already running in another terminal. | Use that one, or `swarm serve --port 8001`. |
| The check says a prediction "still has the ... from the example" | The example line was copied without filling it in. | Write the guess in their own words. |
| `Permission denied` running a script | The learner typed `script.sh` instead of `./script.sh`, or is in the wrong folder. | `pwd`, then `ls`. |
| Typing in vi does odd things, or nothing appears | The learner is not in insert mode, so their keys are vi commands. | `Esc`, then `i`, then type. If the file is now a mess, `Esc`, `:q!`, `Enter` leaves without saving. |
| vi opens with a "swap file" warning | vi was closed without saving earlier, often by closing the terminal. | Press `e` to edit anyway. |

### Lab by lab

- **Lab 2.** Giving the file name without its folder (`meeting-notes.txt`
  instead of `data/meeting-notes.txt`). The worker says so and gives the
  path. Asking for "the count" without saying words or lines: the worker
  counts lines and answers 10.
- **Lab 3.** Using `head` where `tail` is needed, so the summary is the
  report's first line and not its conclusion. Forgetting the `>` so nothing
  is saved.
- **Lab 4.** Adding `&` but leaving out `wait`, so the script ends before the
  workers do. Adding `wait` after each worker, which makes it serial again.
  The check names both.
- **Lab 5.** JSON mistakes: a missing comma after the new line, or `True`
  instead of `true`. `swarm check` names the line. Editing `pipeline.json`
  itself instead of the copy: the check notices and says how to get it back.
- **Lab 6.** A typo in the `cp` line. The run stops and says a peer stopped
  with an error. Start again from `cp peer.sh peer-broken.sh`.
- **Lab 7.** Putting `flock` in the wrong place, so nothing is written at
  all. The check reports "0 of 10" and the README shows the exact line.
- **Lab 8.** This lab has the most typing. Expect a missing `done` at the end
  of the loop, a loop that calls every try "try 1", and `chmod +x` forgotten
  after the first part. The check has a specific message for each.
- **Lab 9.** Choosing by tokens alone. The check asks which way got the
  answer right.
- **Lab 10.** Putting the new rule below `allow * *`, where it never decides
  anything. A misspelt tool name: the gate stops before the agent starts and
  names the line. Leaving `allow * *` in for the last run. The check has a
  message for each.
- **Capstone.** A command written as `find-late.sh` instead of
  `tools/find-late.sh`. Budgets set too low: the run still finishes, and the
  agent is shown over budget. Ask the learner what that would mean for a real
  agent (lab 1).

## Questions learners ask

- **"Is this a real AI?"** No. Small scripts play the agents, so that every
  run does the same thing and can be read line by line. The ideas (context
  windows, briefs, summaries, checks) are the ones real agents need. The end
  of the capstone README says how to swap a real agent in for one tool, where
  a machine has one.
- **"Why are tokens words here?"** A token is a piece of text a little
  shorter than a word. Counting words keeps the sums easy to check with `wc`.
- **"Is the meter what I would really pay?"** No, it is simpler. It counts each
  token once, when it enters a context window. A real agent sends its whole
  context window to the model again on every lap of its loop. Many services
  charge less for the part that has not changed, but a long session still costs
  much more than its new tokens alone.
- **"Does a real agent just overflow, as in lesson 1?"** Often not. Many
  programs use compaction: when the context window is nearly full, they replace
  the conversation with a short summary. The agent can carry on, but anything
  the summary leaves out is gone. A subagent avoids the problem by keeping the
  reading out of the orchestrator's context window in the first place.
- **"Why did my neighbour's lab 7 look different?"** See lab 7 above.
- **"The picture in my run goes by faster than the lesson."** Runs show one
  event per step. Pause with the space bar and use the arrow keys, or pick a
  slower speed.

## Watching a real Claude Code session (optional demo)

Where Claude Code is allowed, the viewer can draw a real session live, with
the same stack as the introduction: person and screen, harness ring, tool
ring, agents, machine. It needs no internet on the viewer's side, but Claude
Code itself needs model access, so on learner machines with no internet this
is an instructor demo, projected for the class. Setup is in
`labkit/sample/claude-session/README.md`. Without Claude Code, replay the
recorded sample: `swarm bridge convert claude-demo
~/swarm-labkit/sample/claude-session/hooks.jsonl`, then open
`?run=claude-demo&pace=real`. The viewer also has two recorded sessions built
in, `?view=claude-session` (two subagents) and `?view=claude-fanout` (four
subagents fanned out and back in, a real counterpart to lesson 4). Each shows
its task at the top, and names the approach at every step: Fan-out, In
parallel, Fan-in, Answer. Pause on each change of approach and ask what
happens next.

Live, the context rings show the real tokens Claude Code reports, drawn
against the model's real window. They are thin: a short session fills a few
percent. That is the lesson: most of what an agent holds is its instructions,
its tools and what it has read, not the conversation, and each subagent starts
with a fresh window of its own. Hover a ring for its numbers. Typing
`/compact` in Claude Code shows compaction: the ring squeezes and drains as
the history is summed up, and the caption gives the sizes before and after.
Ask what was lost (detail) and what was kept (a summary). If the page draws
nothing, check that Claude Code was started with `--settings` (also when
resuming), and on Windows that Claude Code runs inside WSL, not as the Windows
build.

The double ring is the gate from lesson 10. When Claude Code's automatic mode
refuses a call, the call stops there under a no-entry sign. That is the only
refusal the viewer hears about: if you say no yourself, or a deny rule or a
hook blocks the call, it looks like any other call. The gate also does not
show Claude Code waiting for your answer, or which rule decided.

A good prompt asks for two subagents in parallel on a small folder. Ask the
class to predict the picture first: which agent calls the Agent tool, where
the subagents appear, which tools they use, and whether the person ever
talks to a subagent (no: every reply comes from `main`). At real speed,
briefs and results fire along their lines instead of travelling, because a
real session moves faster than the lesson pictures; the legend says so.

## Trying the course with a beginner

Before a real class, watch two or three beginners work through a short version,
one at a time: lesson 0, the introduction, lesson 1 with lab 1, then lesson 10
with lab 10. Allow about 1 hour 40 minutes each, including setup.

Print [beginner-trial-sheet.pdf](beginner-trial-sheet.pdf), one for each
learner. It says when to help and has room for times, for what they said, for
how they answered the question in lesson 1, and for four questions at the end.
The other lessons ask a question too: note anything surprising beside that
lesson's times. This short version skips lab 2, where learners meet `vi`, so
give them the table of keys in
[learner-setup.md](learner-setup.md) before lab 10.

To change the sheet, edit `beginner-trial-sheet.html` and print it to PDF
again.

## Testing the course with an AI agent

Before a release, you can also give
[student-test-agent.md](student-test-agent.md) to an agent that can run
commands and open a browser. It works through the lessons and labs as a student
and reports what does not work or does not match. Ask for the short test after
a small change, and the full test after a large one. Check each finding before
you fix it.

This does not replace watching a beginner: an agent cannot tell you what is
confusing, dull or too long.

## Known limits

These are listed in full in [audit.md](audit.md). The ones that matter in
the room:

- The kit was tested in a Rocky Linux 9 container, as a normal user with no
  network. It has not been tried by a real class.
- Lab 6 can end with two or three batons, but the viewer draws one, because
  one baton is what the picture means. The script's printed summary is where
  learners see the extra batons.
- Lab runs were only tried with teams the size the labs use. A capstone plan
  with many more agents may look crowded.
