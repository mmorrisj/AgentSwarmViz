# Lab 1: Overflow

This lab goes with lesson 1, "Why subagents".

An agent can only hold so much text at once. That space is called its
*context window*, and the amount it can hold is its *budget*. In the labs one
*token* is one word, so a budget of 1,000 means 1,000 words.

In this lab an agent has to count the errors in five log files. First one
agent does it alone. Then a team does it, with one *subagent* (a helper agent)
for each file.

**You will practise:** running scripts and reading what they print.

## Before you start

1. Start the viewer in one terminal and leave it running:

   ```bash
   swarm serve
   ```

2. Open the viewer in your browser and choose **Watch your current run live**
   under **My runs**. (If you have not done this before, see "Try the sample
   run" in `~/swarm-labkit/README.md`.)

3. In a second terminal, go to this lab's folder. Every command in this lab
   must be run from inside this folder:

   ```bash
   cd ~/swarm-labkit/labs/01-overflow
   ```

## Predict

4. There are five log files in the `data` folder. Each has 300 words. The
   agent has a budget of 1,000 words. What do you think will happen when one
   agent reads all five? Write your guess, in your own words between the
   quotes:

   ```bash
   echo "I think that ..." > predict.txt
   ```

## Do and watch

5. Run the single agent, and watch the viewer while it runs:

   ```bash
   ./solo.sh
   ```

   In the viewer, look at the ring around the agent. It fills a little more
   with each file. Notice what happens to the ring after the fourth file.

6. Read what the script printed in the terminal. The table has one line for
   each agent. `holds` is how many words were put into its context window and
   `budget` is how many fit. Find these things:

   - the line for `solo` in the table, which ends with `OVER BUDGET by 500`
   - the sentence that says how many words solo forgot
   - solo's answer, and the true answer

7. Now run the team, and watch the viewer again:

   ```bash
   ./team.sh
   ```

   This time look at each ring. No ring gets anywhere near full.

8. Read what this script printed. Compare the table with the one from step 6,
   and compare the two answers.

   Each worker holds 315 words: its 300-word file, plus 15 words of
   instructions that the orchestrator sent it. Those instructions are called a
   *brief*, and lab 2 is about them. Notice also that the team used a few more
   tokens in total than the single agent did (1,580 against 1,500). A team is
   not cheaper. What it buys is that no single agent has to hold everything.

## Explain

9. Why did the single agent get the wrong answer, and why did the team get it
   right? Write one sentence in your own words:

   ```bash
   echo "The single agent ... but the team ..." > explain.txt
   ```

## Check your work

```bash
./check.sh
```

It lists each step as `[done]` or `[to do]`, and tells you what to look at.

## What to take away

One agent had to hold 1,500 words in a space for 1,000, so it lost the oldest
ones, and with them three of the errors. On the team, each subagent held only
one file, and the orchestrator held only five short answers.
