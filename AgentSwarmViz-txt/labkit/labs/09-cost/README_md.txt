# Lab 9: Count the cost

This lab goes with lesson 9, "Cost, and when not to".

Every agent on a team costs tokens: it has to be given a brief, and it has to
read what it needs for itself. So a team is not always the better choice.

Here the job is to count the errors in some log files. There is a small
version of the job (one short file) and a large one (five long files). You
will do each with one agent and with a team, read what each run cost, and
decide which approach suits which job.

**You will practise:** comparing the output of several runs.

## Before you start

Start the viewer and watch your current run, as in lab 1. Then go to this
lab's folder:

```bash
cd ~/swarm-labkit/labs/09-cost
```

## Predict

1. See how big the two jobs are. `wc -w` counts words, and in the labs one
   word is one token:

   ```bash
   wc -w data/small.txt
   ```

   ```bash
   wc -w data/big-*.txt
   ```

   Every agent in this lab can hold 1000 words. For each job, do you think
   one agent or a team will be the better choice? Write your guess:

   ```bash
   echo "Small job: ... Large job: ..." > predict.txt
   ```

## Do and watch

2. Do the small job with one agent:

   ```bash
   ./run.sh small solo
   ```

   The viewer shows one agent. The number at the top of the viewer is the
   token meter: the total used by the whole run so far. The script prints the
   same total at the end.

3. Do the small job with a team:

   ```bash
   ./run.sh small team
   ```

   A small job cannot be split, so the orchestrator has one subagent count
   and a second one count again as a check. Each of them has to read the file
   for itself.

4. Do the large job with one agent:

   ```bash
   ./run.sh large solo
   ```

   Watch the agent's ring, which shows how full its context window is.

5. Do the large job with a team:

   ```bash
   ./run.sh large team
   ```

   This job splits cleanly: one file for each subagent.

6. See the four runs side by side:

   ```bash
   ./compare.sh
   ```

   For each job, compare two things: how many tokens each way used, and
   whether the answer was right.

7. Decide which way suits each job. Write `solo` or `team` in place of the
   dots. The first command starts the file, and `>>` in the second adds a
   line to it:

   ```bash
   echo "small: ..." > decision.txt
   ```

   ```bash
   echo "large: ..." >> decision.txt
   ```

   Check what you wrote:

   ```bash
   cat decision.txt
   ```

## Explain

8. The team cost more tokens than one agent on both jobs. Why was it still
   the right choice for one of them? Write one sentence in your own words:

   ```bash
   echo "The team was worth it for the ... job because ..." > explain.txt
   ```

## Check your work

```bash
./check.sh
```

## What to take away

On the small job the team got the same answer as one agent for more than
twice the tokens. On the large job one agent ran out of room and got the
answer wrong, while the team got it right for only a little more. Use
subagents when a job is too big for one context window, splits into separate
parts, or needs a separate check. Otherwise one agent is cheaper and simpler.
