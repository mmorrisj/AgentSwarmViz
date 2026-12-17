# Lab 3: Return the summary

This lab goes with lesson 3, "Context isolation".

A subagent does its work in its own *context window*, the space where it holds
text. The orchestrator sees none of that work. It only gets what the subagent
sends back, and whatever comes back goes into the orchestrator's own context
window.

In this lab a subagent checks 1,999 files and writes a report 2,000 lines
long. You will send the whole report back to the orchestrator, then send back
only a one-line summary, and compare.

**You will practise:** `wc`, `head`, `tail`, and sending output to a file.

## Before you start

Start the viewer and watch your current run, as in lab 1. Then go to this
lab's folder:

```bash
cd ~/swarm-labkit/labs/03-summary
```

## Predict

1. The orchestrator, `lead`, has a budget of 1,000 words. The report will be
   about 8,000 words. What do you think will happen to the lead if the whole
   report is sent back to it? Write your guess:

   ```bash
   echo "I think the lead will ..." > predict.txt
   ```

## Do and watch

2. Let the worker do its job and write its report. Nothing appears in the
   viewer yet, because nothing has been sent to anyone:

   ```bash
   ./make-report.sh
   ```

3. Find out how big the report is. `wc -l` counts lines and `wc -w` counts
   words:

   ```bash
   wc -l work/report.txt
   ```

   ```bash
   wc -w work/report.txt
   ```

4. Look at the first five lines with `head`:

   ```bash
   head -n 5 work/report.txt
   ```

5. Look at the last line with `tail`:

   ```bash
   tail -n 1 work/report.txt
   ```

   The worker ended its report with a one-line summary.

6. Send the **whole** report back to the lead, and watch the viewer:

   ```bash
   ./return.sh full
   ```

   Look at the block that travels back, and at the lead's ring when it
   arrives.

7. Read the table the script printed, and the sentence under it. The worker
   holds its own 8,000 words and has room for them. Find the line for `lead`,
   which ends with `OVER BUDGET`.

8. Now make a file that holds only the summary. The `>` sign sends what a
   command prints into a file instead of onto the screen:

   ```bash
   tail -n 1 work/report.txt > work/summary.txt
   ```

   Check what is in it:

   ```bash
   cat work/summary.txt
   ```

9. Send back **only the summary**, and watch the viewer:

   ```bash
   ./return.sh summary
   ```

   This time the block shrinks on its way back. That is how the viewer shows
   work being summed up.

10. Read the table again and compare the lead's line with the one from step 7.

## Explain

11. The worker did the same work both times. Why was the lead fine the second
    time? Write one sentence in your own words:

    ```bash
    echo "The lead was fine because ..." > explain.txt
    ```

## Check your work

```bash
./check.sh
```

## What to take away

The worker's 8,000 words stayed in the worker's own context window. Only what
it returned reached the lead. A subagent that returns a short summary keeps
the orchestrator's context window almost empty, however much work it did.
