# Lab 8: Break it, then fix it

This lab goes with lesson 8, "Failure and verification".

Subagents fail. Some failures are easy to see: the agent stops and says so.
Others are silent: the agent reports success, and its answer is wrong. Asking
an agent to try again is a *retry*. Having a separate agent test the answer is
*verification*.

Here an orchestrator gives one worker a job: add up fifteen amounts. You will
make the worker fail on purpose, read how it failed, give it more tries, and
then add a checker that catches what retries cannot.

**You will practise:** `chmod`, exit codes, and a `for` loop.

## Before you start

Start the viewer and watch your current run, as in lab 1. Then go to this
lab's folder:

```bash
cd ~/swarm-labkit/labs/08-failure
```

## Predict

1. A worker is asked for a total. It reports that it has finished, and sends
   back a number. Does that tell you the number is right? Write what you
   think, and why:

   ```bash
   echo "I think that ..." > predict.txt
   ```

## Do and watch

2. Make your own copy of the team script to work on:

   ```bash
   cp team-start.sh my-team.sh
   ```

   Every file has *permissions* that say who may do what with it. A script
   needs the *execute* permission before it can be run. Take that permission
   away from the worker (`-x` means "remove execute"):

   ```bash
   chmod -x worker.sh
   ```

3. Run the team, and call this run `denied`:

   ```bash
   ./my-team.sh denied
   ```

   In the viewer the worker flashes red and breaks apart: it failed. The
   terminal says `Permission denied`.

4. Every command leaves behind an *exit code* when it ends: a number that
   says how it went. 0 means it worked, and anything else means it did not.
   The team script printed the worker's exit code. See it for yourself by
   running the worker directly. `echo $?` prints the exit code of the command
   before it:

   ```bash
   ./worker.sh worker 1; echo $?
   ```

   126 means "this file exists, but I am not allowed to run it".

5. Give the permission back (`+x` means "add execute"):

   ```bash
   chmod +x worker.sh
   ```

6. Run the team again, and call this run `once`:

   ```bash
   ./my-team.sh once
   ```

   The worker runs now, but it still fails: the tool it needs is busy. This
   time the exit code is 1, which just means "something went wrong".

7. A busy tool may be free a moment later, so it is worth asking again. Open
   your team script in the text editor `vi`:

   ```bash
   vi my-team.sh
   ```

8. Find the comment that says `YOUR JOB`. Under it is one line, which gives
   the worker a single try:

   ```bash
   try_worker 1
   ```

9. Replace that one line with these three, which give it up to five tries:

   ```bash
   for try in 1 2 3 4 5; do
     try_worker "$try" && break
   done
   ```

   `for` repeats the lines between `do` and `done`, with `try` set to 1, then
   2, and so on. `&&` means "and if that worked, then". `break` leaves the
   loop early. So the middle line says: try the worker, and if it worked,
   stop trying.

   Save the file and leave vi: press `Esc`, then type `:wq` and press `Enter`.

10. Run the team, and call this run `retry`:

    ```bash
    ./my-team.sh retry
    ```

    In the viewer the lead asks the worker again after each failure, and a
    small counter on the worker shows the retries. The third try sends back
    an answer.

11. The team has an answer and nothing printed an error. Check it yourself.
    This command adds up the amounts:

    ```bash
    awk '{ sum += $1 } END { print sum }' data/amounts.txt
    ```

    Compare it with the team's answer. The worker said it had succeeded, and
    it was wrong.

12. A retry only helps when the failure can be seen. To catch a wrong answer
    you need someone else to test it. `checker.sh` plays a separate agent
    that adds the amounts up for itself and compares. Open your team script
    again:

    ```bash
    vi my-team.sh
    ```

13. Change the middle line of your loop so that a try only counts if the
    checker agrees:

    ```bash
    for try in 1 2 3 4 5; do
      try_worker "$try" && ./checker.sh checker && break
    done
    ```

    Save the file and leave vi: press `Esc`, then type `:wq` and press `Enter`.

14. Run the team, and call this run `checked`:

    ```bash
    ./my-team.sh checked
    ```

    In the viewer a checker joins the team after the third try. It reports a
    problem, the lead asks the worker again, and the checker passes the next
    answer.

15. See what the extra care cost. The last line of each table is the total
    for the run:

    ```bash
    swarm show lab8-retry
    ```

    ```bash
    swarm show lab8-checked
    ```

If your team script stops working and you cannot see why, start again from a
fresh copy with `cp team-start.sh my-team.sh` and make the changes again.

## Explain

16. The retry loop got an answer, but only the checker got the right one.
    What can a checker catch that a retry cannot? Write one sentence in your
    own words:

    ```bash
    echo "A checker can catch ... because ..." > explain.txt
    ```

## Check your work

```bash
./check.sh
```

## What to take away

An exit code tells you about the failures an agent knows it had, and a retry
loop deals with those. It cannot tell you about an agent that finished
happily with the wrong answer. Only a separate check catches that. Both cost
extra tokens, so use them where a wrong answer would matter.
