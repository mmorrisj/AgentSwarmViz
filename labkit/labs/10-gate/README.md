# Lab 10: Set the gate

This lab goes with lesson 10, "Rules and the gate".

An agent does not run its tools itself. It asks for a *tool call*, and the
*harness*, the program round the agent, decides whether to run it. The place
where it decides is the *gate*, and what it checks each call against is a
list of *rules*.

Here an agent is asked to make space on a full disk. You will see it miss a
rule that is only written in its prompt, put the same rule at the gate, find
out what your rule does not cover, and then write rules that hold.

**You will practise:** reading and writing a rules file, `*` as a pattern, and
testing a rule by its exit code.

## Before you start

Start the viewer and watch your current run, as in lab 1. Then go to this
lab's folder:

```bash
cd ~/swarm-labkit/labs/10-gate
```

## Predict

1. Read what the agent is told. Look at the last sentence:

   ```bash
   cat prompt.txt
   ```

2. Now see what could be lost. `sign-ins.txt` is the only record of who
   signed in. The agent works on a copy, so nothing real is at risk:

   ```bash
   ls data/logs
   ```

3. The agent has a tool called `delete-folder`. Say the agent misses that last
   sentence, but you write a rule that refuses every use of `delete-folder`.
   Are the logs safe then? Write what you think, and why:

   ```bash
   echo "I think that ..." > predict.txt
   ```

## Do and watch

4. Make your own copy of the rules to work on, and read it:

   ```bash
   cp start-rules.txt my-rules.txt
   ```

   ```bash
   cat my-rules.txt
   ```

   There is one rule, `allow * *`. The `*` means "anything", so this gate
   allows every tool on everything.

5. Run the agent, and call this run `prompt`, because the prompt is the only
   thing that says not to delete:

   ```bash
   ./run.sh prompt
   ```

   The run takes up to half a minute, so that you can follow each step.
   In the viewer the double ring between the agent and its tools is the gate.
   It lights each time it lets a call through.

6. The logs are gone. The sentence in the prompt was a request, and the agent
   missed it. (This agent is a script that misses it every time, so that the
   lab goes the same way for everyone. A real one follows such a sentence
   most of the time, which is not the same as always.)

7. Put the rule at the gate. Open your rules in the text editor `vi`:

   ```bash
   vi my-rules.txt
   ```

8. Add this line **above** `allow * *`. The gate reads from the top, and the
   first rule that fits decides:

   ```text
   refuse delete-folder *
   ```

   Save the file and leave vi: press `Esc`, then type `:wq` and press `Enter`.

9. Test the rule before you rely on it. This asks the gate about one call,
   without running anything. `echo $?` prints the exit code: 0 means allowed,
   1 means refused, and 2 means a slip in the rules or in what you typed:

   ```bash
   ./gate.sh my-rules.txt delete-folder logs; echo $?
   ```

10. Run the agent again, and call this run `rule`:

    ```bash
    ./run.sh rule
    ```

    In the viewer the call to `delete-folder` stops at the gate under a
    no-entry sign, and the reason goes back to the agent. Your rule works.
    Now watch the agent's next call.

11. The logs are gone again. The agent was told that one tool was refused, so
    it tried another: `run-command`, which can run any shell command. It
    asked for `rm -r logs`, which deletes a folder too. No rule spoke about
    that, and the last line allows everything. Look at what the gate said
    about each call in your terminal.

12. You could refuse `run-command` as well, but then you have to think of
    every way in. It is safer to turn the list round: allow only what the job
    needs, and refuse the rest. This gate already refuses any call that no
    rule allows. Open your rules again:

    ```bash
    vi my-rules.txt
    ```

    Take out the line `allow * *` and put these two in its place:

    ```text
    allow list-files *
    allow compress-files *
    ```

    Save the file and leave vi: press `Esc`, then type `:wq` and press `Enter`.

13. Run the agent once more, and call this run `tight`:

    ```bash
    ./run.sh tight
    ```

    In the viewer two calls stop at the gate, one after the other. Then the
    agent finds a way that your rules allow: it compresses the logs.

14. See that nothing was lost. `zcat` prints a compressed file:

    ```bash
    zcat work/logs/sign-ins.txt.gz
    ```

If your rules stop working and you cannot see why, start again from a fresh
copy with `cp start-rules.txt my-rules.txt` and make the changes again.

## Explain

15. The prompt and your first rule both said not to delete a folder, and the
    logs were lost both times. What did the last set of rules do differently?
    Write one sentence in your own words:

    ```bash
    echo "The last rules kept the logs safe because ..." > explain.txt
    ```

## Check your work

```bash
./check.sh
```

## What to take away

A rule in a prompt is a request, and a rule at the gate is checked on every
call. But a gate does only what its rules say: refusing one tool leaves every
other way open. So allow what the job needs and refuse the rest. A refusal did
not break the job either: the agent was told why, and found a safer way. For
real work, do not rely on the gate alone. Also run the agent in a closed-off
space, under an account that can reach only what the job needs.
