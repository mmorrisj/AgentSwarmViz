# Lab 7: The race

This lab goes with lesson 7, "Shared memory".

*Shared memory* is a common notebook that every agent on a team can read and
write. Here it is one file. When two agents write to it at the same moment,
their writes can collide. That is called a *race*, because the result depends
on who gets there first.

Two subagents will each write five lines to the same notes file. You will
watch the file get damaged, then fix it with a *lock*: a way for one agent to
say "wait until I have finished writing".

Lesson 7 fixed the same problem in another way: each note has one owner, and
only the owner writes to it. A lock is for when several agents do have to
write to the same place.

**You will practise:** adding to a file with `>>`, and locking with `flock`.

## Before you start

Start the viewer and watch your current run, as in lab 1. Then go to this
lab's folder:

```bash
cd ~/swarm-labkit/labs/07-race
```

## Predict

1. Two workers will each add five lines to one file, at the same time. Each
   line is written in two parts, with a short pause in the middle. How many of
   the ten lines do you think will come out whole? Write your guess:

   ```bash
   echo "I think ... of the 10 lines will be whole." > predict.txt
   ```

## Do and watch

2. Read the script that writes one line:

   ```bash
   cat write-line.sh
   ```

   `>>` adds text to the end of a file without removing what is already
   there. The script uses it twice: once for the start of the line and once
   for the end.

3. Run the two workers with no lock:

   ```bash
   ./run.sh race
   ```

   In the viewer, the disc below the team is shared memory. Each write drops
   onto it. When both workers have finished, the picture shows that their
   writes collided. The lead then stops with an error, because it cannot use
   the damaged notes. Your terminal shows no error.

4. Read the notes file the script printed. Find a line where one worker's
   words landed in the middle of the other's. Compare the number of whole
   lines with your prediction. The number can change from run to run, because
   it depends on exactly when each worker writes.

5. Now fix it. Make a copy of the worker script and open the copy in the
   text editor `vi`:

   ```bash
   cp writer.sh writer-locked.sh
   ```

   ```bash
   vi writer-locked.sh
   ```

6. Find the line that starts with `./write-line.sh`. Put the lock in front
   of it, on the same line, so that it reads:

   ```bash
   flock work/notes.lock ./write-line.sh "$name" "$number"
   ```

   `flock` takes a lock, runs the command, then lets the lock go. The lock is
   a file, here `work/notes.lock`. While one worker holds it, any other worker
   that asks for the same lock waits its turn.

   Save the file and leave vi: press `Esc`, then type `:wq` and press `Enter`.

7. Run the two workers again, this time with your script:

   ```bash
   ./run.sh locked
   ```

   In the viewer the writes still drop onto shared memory, and this time
   nothing collides.

8. Read the notes file again. Every line should be whole.

## Explain

9. The two workers still ran at the same time in the second run. Why did
   their lines no longer get mixed up? Write one sentence in your own words:

   ```bash
   echo "The lines stayed whole because ..." > explain.txt
   ```

## Check your work

```bash
./check.sh
```

## What to take away

Shared memory saves sending messages, but two agents writing to the same
place at the same moment damage each other's work, and no error is printed.
A lock makes them take turns for the short time each write lasts. The rest of
their work still happens side by side. If you can give each agent a place of
its own to write, as in the lesson, you need no lock.
