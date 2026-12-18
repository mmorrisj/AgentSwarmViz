# Lab 4: Serial versus parallel

This lab goes with lesson 4, "Fan-out and fan-in".

When the parts of a job do not depend on each other, an orchestrator can hand
them all out at once. That is called *fan-out*. Gathering the results back in
is *fan-in*. Doing the parts one after another is called running them *in
serial*, and doing them at the same time is running them *in parallel*.

Here three subagents each have a job that takes four seconds. You will run
them in serial, then change one script so they run in parallel, and time both.

**You will practise:** background jobs (`&` and `wait`), and `time`.

## Before you start

Start the viewer and watch your current run, as in lab 1. Then go to this
lab's folder:

```bash
cd ~/swarm-labkit/labs/04-parallel
```

## Predict

1. Each of the three workers takes four seconds. How long do you think all
   three will take one after another, and how long at the same time? Write
   your guess:

   ```bash
   echo "One after another: ... seconds. At the same time: ... seconds." > predict.txt
   ```

## Do and watch

2. Run the three workers in serial. Putting `time` in front of a command
   tells you how long it took:

   ```bash
   time ./serial.sh
   ```

   In the viewer, only one worker is working at any moment.

3. When it finishes, `time` prints three lines. The one called `real` is how
   long you waited. Make a note of it. It will be a second or so more than the
   workers' own time, because starting the agents takes a moment too.

4. Look at the end of `serial.sh` to see how it starts the workers:

   ```bash
   tail -n 8 serial.sh
   ```

5. Open `parallel.sh` in the text editor `vi`. Lab 2 has a box on using vi
   if you need a reminder:

   ```bash
   vi parallel.sh
   ```

   It is a copy of `serial.sh`. Near the end are three lines that each start a
   worker. Make two changes:

   - Put a space and an `&` at the end of each of those three lines. The `&`
     means "start this and carry on without waiting for it".
   - Add a new line straight after them that says only `wait`. It means
     "pause here until everything started with `&` has finished".

   When you are done, that part should look like this:

   ```bash
   "$kit/agents/slow-worker.sh" worker-1 &
   "$kit/agents/slow-worker.sh" worker-2 &
   "$kit/agents/slow-worker.sh" worker-3 &
   wait
   ```

   Save the file and leave vi: press `Esc`, then type `:wq` and press `Enter`.

   If the script stops working after your changes and you cannot see why,
   start again from a fresh copy and make the two changes again:

   ```bash
   cp serial.sh parallel.sh
   ```

6. Run your version, and time it:

   ```bash
   time ./parallel.sh
   ```

   In the viewer, all three workers are working at once.

7. Compare the two `real` times.

## Explain

8. The workers did the same amount of work both times. Why was the second run
   faster? Write one sentence in your own words:

   ```bash
   echo "It was faster because ..." > explain.txt
   ```

## Check your work

```bash
./check.sh
```

## What to take away

Running the workers in parallel took about as long as the slowest one, not as
long as all three added together. This only works because the three jobs did
not depend on each other.
