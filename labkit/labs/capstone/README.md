# Capstone: Design a swarm

This lab comes after all ten lessons. In the other labs the team was given
to you. Here you design it.

**The job.** A shop has 40 orders, listed in `data/orders.txt`. Some are
late. The manager wants a one-line report that says how many items there are
in the late orders altogether.

You will choose a shape for the team, split the job between agents, write
each one a brief, add a separate check, then run your team and present it.

**You will practise:** everything so far: plan files, briefs, budgets and
reading a run.

## Before you start

Start the viewer and watch your current run, as in lab 1. Then go to this
lab's folder:

```bash
cd ~/swarm-labkit/labs/capstone
```

## Predict

1. Look at the job and at the tools your agents can use:

   ```bash
   head -n 5 data/orders.txt
   ```

   ```bash
   wc -w data/orders.txt
   ```

   | Tool | What it does |
   |---|---|
   | `tools/find-late.sh` | Reads orders and keeps only the late ones. |
   | `tools/add-items.sh` | Reads orders and adds up their items, giving one number. |
   | `tools/write-report.sh` | Reads one number and writes the one-line report. |
   | `tools/check-report.sh` | Reads a report and checks its number against the orders. |

   Each tool reads what it is given and prints its result. You can try one by
   hand, for example `tools/find-late.sh < data/orders.txt`.

   Lesson 5 said: use a pipeline when the steps are known in advance, and an
   orchestrator when the next step depends on what is found. Which shape
   suits this job? Write your choice and your reason before you build it:

   ```bash
   echo "I will use a ... because ..." > predict.txt
   ```

## Do and watch

2. Decide how to split the job. Each working agent runs one tool. Give each
   agent a name that says what it does.

3. Decide each agent's budget: the number of words it can hold. An agent has
   to hold everything it is given, so look at how many words each tool
   prints. For example:

   ```bash
   tools/find-late.sh < data/orders.txt | wc -w
   ```

   Give each agent a little more than it needs, and no more. A brief counts
   too.

4. Make your own copy of the starting plan and open it in the text editor
   `vi`:

   ```bash
   cp plan-start.json plan.json
   ```

   ```bash
   vi plan.json
   ```

5. Fill in the plan. Everywhere it says `...`, put your own choice:

   - `shape` is `pipeline` or `orchestrator`.
   - `agents` needs one line for each agent, in the order they work. Copy the
     line that is there to make more: move to it, press `Esc`, then `yy` to
     copy it and `p` to paste the copy below. Every line except the last ends
     with a comma.
   - `command` is the tool the agent runs, for example `tools/find-late.sh`.
   - `brief` is the file that holds the agent's brief. You will write those
     in the next step.
   - If you chose an orchestrator, add this as the first agent:
     `{"name": "lead", "orchestrator": true, "budget": 100},`
   - `verify` is the separate check from lesson 8. Give it the checking tool
     as its command.

   Lab 5 has two finished plans you can look at for the layout:
   `../05-shape/pipeline.json` and the one printed in its README.

   Save the file and leave vi: press `Esc`, then type `:wq` and press
   `Enter`. Lab 2 has a box on using vi if you need a reminder.

6. Write a brief for each working agent, as you did in lab 2. Each brief
   needs three lines: the goal, the input, and the expected output. For an
   agent called `finder` you could start like this, with your own words in
   place of the dots:

   ```bash
   mkdir -p briefs
   ```

   ```bash
   vi briefs/finder.txt
   ```

   ```text
   Goal: ...
   Input: ...
   Expected output: ...
   ```

   Save each brief the same way: `Esc`, then `:wq` and `Enter`.

   In these labs the agents are scripts, so they do not read their briefs.
   A real agent would have nothing else to go on. The words in a brief still
   count against the agent's budget.

7. Check your plan. Fix each problem it names, and check again until it says
   the plan looks good:

   ```bash
   swarm check plan.json
   ```

8. Run your team and watch it in the viewer:

   ```bash
   swarm run plan.json
   ```

   The right report is `Late orders hold 50 items in all.` and the checker
   should pass it.

9. See what each agent held:

   ```bash
   swarm show
   ```

   If an agent is over its budget, `swarm run` says so at the end. These
   tools are scripts, so they still give the right answer. A real agent that
   is over its budget loses part of what it was given, as in lab 1. Change
   the plan and run it again until every agent fits.

## Explain

10. Present your team. Write two or three sentences that someone who has not
    seen your plan could follow: which shape you chose and why, what each
    agent does, and what the verify step protects against. Write them in
    vi, in a new file called `present.txt`:

    ```bash
    vi present.txt
    ```

    Press `i` to start typing. When you are done, press `Esc`, then type `:wq`
    and press `Enter`.

    If your class presents out loud, play your run in the viewer and read
    this out.

## Check your work

```bash
./check.sh
```

## Going further: a real agent

This part is optional and needs a real AI model, which the lab machines may
not have. Ask your instructor.

A `command` in a plan can be any command that reads its input and prints a
result. So if your machine has a command-line AI agent, you can let it do one
agent's part: replace that agent's tool with the command that sends the
agent's brief and input to the model. Keep the verify step exactly as it is.
A real agent can be wrong in ways a script cannot, and that is what the
checker is for.

## What to take away

Designing a team is a set of choices you can now make on purpose: a shape
that fits how the job unfolds, a brief that tells each agent all it needs, a
budget each one can stay within, and a separate check on the result.
