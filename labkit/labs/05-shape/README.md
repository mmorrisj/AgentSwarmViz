# Lab 5: Rewire the shape

This lab goes with lesson 5, "Pipeline or orchestrator".

The same job can be given to a team in different *shapes*. In a *pipeline*
the agents stand in a line, and each one passes its result straight to the
next. With an *orchestrator*, one agent is in charge: it hands each worker its
part and every result comes back to it.

Here three agents turn a server log into a short report of its most common
errors. You will run them as a pipeline, then change one file so that the same
three agents work for an orchestrator, and compare who saw what.

**You will practise:** pipes (`|`), and editing a plan file.

## Before you start

Start the viewer and watch your current run, as in lab 1. Then go to this
lab's folder:

```bash
cd ~/swarm-labkit/labs/05-shape
```

## Predict

1. The log has 491 words. Three agents will work in a line: the first finds
   the error lines, the second counts each kind, the third keeps the top
   three. Only the first one reads the log. How many words do you think reach
   the third agent? Write your guess:

   ```bash
   echo "I think about ... words reach the third agent." > predict.txt
   ```

## Do and watch

2. First do the job by hand, one stage at a time. Look at the start of the
   log:

   ```bash
   head -n 8 data/server-log.txt
   ```

   This command finds the errors. `grep -o` prints only the part of each line
   that matches, here the word ERROR and everything after it:

   ```bash
   grep -o 'ERROR.*' data/server-log.txt
   ```

3. A *pipe*, written `|`, sends what one command prints into the next command
   instead of onto the screen. Add a second stage that counts each kind of
   error and puts the most common first:

   ```bash
   grep -o 'ERROR.*' data/server-log.txt | sort | uniq -c | sort -rn
   ```

   Then add a third stage that keeps only the first three lines:

   ```bash
   grep -o 'ERROR.*' data/server-log.txt | sort | uniq -c | sort -rn | head -n 3
   ```

   That is the finished report. Notice that each stage only ever sees what the
   stage before it printed.

4. Now let three agents do those three stages. A *plan file* lists the agents
   on a team. Look at the one for the pipeline:

   ```bash
   cat pipeline.json
   ```

   Each agent has a `name`, a `budget` (how many words it can hold) and a
   `command`, which is its stage of the pipe you just ran. The `shape` line
   says how results move between them.

5. Check the plan, then run it:

   ```bash
   swarm check pipeline.json
   ```

   ```bash
   swarm run pipeline.json
   ```

   In the viewer the three agents stand in a row, and each result travels
   along the row to the next agent.

6. See how much each agent held:

   ```bash
   swarm show lab5-pipeline
   ```

   Compare the `holds` number for the reporter with your prediction.

7. Now give the same three agents an orchestrator. Make a copy of the plan
   and open the copy in the text editor `vi`:

   ```bash
   cp pipeline.json orchestrator.json
   ```

   ```bash
   vi orchestrator.json
   ```

   Make three changes:

   - Change the run name to `lab5-orchestrator`.
   - Change the shape to `orchestrator`.
   - Add one new line at the top of the list of agents, for the agent in
     charge. Do not forget the comma at its end. In vi, move to the `"agents"`
     line, press `A`, then `Enter` to start the new line.

   When you are done, the file should look like this:

   ```json
   {
     "run": "lab5-orchestrator",
     "shape": "orchestrator",
     "input": "data/server-log.txt",
     "agents": [
       {"name": "lead", "orchestrator": true, "budget": 100},
       {"name": "finder", "budget": 600, "command": "grep -o 'ERROR.*'"},
       {"name": "counter", "budget": 100, "command": "sort | uniq -c | sort -rn"},
       {"name": "reporter", "budget": 100, "command": "head -n 3"}
     ]
   }
   ```

   Save the file and leave vi: press `Esc`, then type `:wq` and press `Enter`.

8. Check your plan. If it finds a problem, it names the line and says how to
   fix it. Fix it and check again until it says the plan looks good:

   ```bash
   swarm check orchestrator.json
   ```

   If you get stuck, start again from a fresh copy with the `cp` command in
   step 7.

9. Run your plan:

   ```bash
   swarm run orchestrator.json
   ```

   In the viewer the lead is in the middle. Each worker gets its part from
   the lead, and every result goes back to the lead.

   The lead sends every worker a short brief of 11 words. For the counter and
   the reporter it adds the result so far, because they have no other way to
   get it. That is why the workers hold a little more than in the pipeline.

10. See how much each agent held this time:

    ```bash
    swarm show lab5-orchestrator
    ```

    The report is the same as before. Compare the two tables: which agents
    held more than in the pipeline, and what is the last line, the total for
    the whole run?

## Explain

11. In the pipeline, no agent saw both the log and the final report. Which
    agent saw every result when there was an orchestrator, and why? Write one
    sentence in your own words:

    ```bash
    echo "With an orchestrator, the ... saw every result because ..." > explain.txt
    ```

## Check your work

```bash
./check.sh
```

## What to take away

In a pipeline each agent sees only what the one before it passed on, so little
is carried along, but the order of the steps is fixed. With an orchestrator
every result passes through the lead's one context window. That costs more
tokens, and in return the lead can read each result and decide what happens
next.
