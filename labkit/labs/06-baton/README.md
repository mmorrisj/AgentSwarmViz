# Lab 6: Pass the baton

This lab goes with lesson 6, "Peer swarms and handoffs".

A *swarm* is a team with no orchestrator. Its agents are *peers*, which means
equals. Because nobody is in charge all the way through, the peers pass a
*baton*: whoever holds it is in charge right now, and only that peer may
work. Passing it on is called a *handoff*.

Here three peers share a job of six steps and take turns. The baton is a
file. You will run them with the rule, then break the rule so that more than one
peer holds a baton at once, and see what happens to the job.

**You will practise:** checking whether a file exists, and `mv` and `cp`.

## Before you start

Start the viewer and watch your current run, as in lab 1. Then go to this
lab's folder:

```bash
cd ~/swarm-labkit/labs/06-baton
```

## Predict

1. The job has six steps, and each must be done once, in order. Suppose two
   peers each believe they hold the baton and both do "the next step" at the
   same moment. What do you think happens to the six steps? Write your guess:

   ```bash
   echo "I think that ..." > predict.txt
   ```

## Do and watch

2. Read the script that plays one peer. It is short, and the lines that start
   with `#` explain it:

   ```bash
   cat peer.sh
   ```

   Two lines matter most. The line that starts with `until` waits for the
   file `work/baton/NAME` to exist: `[ -e FILE ]` asks "does this file
   exist?". The line that starts with `mv` hands the baton on. `mv` *moves* a
   file, so once it has run the peer no longer has the baton.

3. Run the three peers:

   ```bash
   ./run.sh rule
   ```

   In the viewer the three peers stand in a row, and the halo is the baton.
   Only the peer with the baton is working. Each handoff comes with a short
   message to the next peer.

4. Read what the script printed. All six steps were done once, in order, and
   there was never more than one baton.

5. While nobody is running, look at where the baton ended up:

   ```bash
   ls work/baton
   ```

6. Now break the rule. Make a copy of the peer script and open the copy in
   the text editor `vi`:

   ```bash
   cp peer.sh peer-broken.sh
   ```

   ```bash
   vi peer-broken.sh
   ```

   Near the end, find the line that begins with the word `mv`. It is the
   line under the comment about `mv`, not the comment itself. Change the word
   `mv` to `cp` and nothing else. `cp` *copies* a file, so the next peer gets a baton
   and this peer keeps one too. The line should now read:

   ```bash
   cp "work/baton/$name" "work/baton/$next"
   ```

   Save the file and leave vi: press `Esc`, then type `:wq` and press `Enter`.

7. Run the peers again, this time with your broken script:

   ```bash
   ./run.sh broken
   ```

   Watch the viewer closely. The picture draws one baton, because there
   should only ever be one. Look instead at which peers are working: now two
   of them work at the same moment.

8. Read what the script printed, and compare it with step 4. Which steps were
   done twice, and which were never done?

9. Count the batons that are left. Each peer kept its own when it passed one
   on, so now every peer has one:

   ```bash
   ls work/baton
   ```

## Explain

10. Nothing in the broken run printed an error. Why did the job still go
    wrong? Write one sentence in your own words:

    ```bash
    echo "The job went wrong because ..." > explain.txt
    ```

## Check your work

```bash
./check.sh
```

## What to take away

The baton only works if there is exactly one. Moving it keeps that true, and
copying it does not. With more than one baton, two peers each did "the next step"
without knowing about the other, so some steps were done twice and others
were never done, and no error told anyone.
