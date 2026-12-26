# Swarm lab kit

The lab kit lets you do the hands-on labs in your terminal and watch your own
work in the viewer, drawn with the same pictures as the lessons.

An *agent* is an AI program that is given a job and works on it by itself. In
these labs no real AI is used: small scripts play the part of the agents, so
that you can see exactly what each one does.

It has three parts:

- **`swarm`**, a command that the lab scripts use to record what happens. Each
  thing that happens is called an *event*, for example "an agent started" or
  "a brief was sent".
- **Run files.** A *run* is one go at a lab. Its events are kept in one file in
  the folder `~/swarm-runs`.
- **The viewer**, which you open in a web browser. It shows the lessons and
  your runs.

Nothing here needs the internet or an administrator password.

## Install

You will be given one file, `swarm-labkit.tar.gz`. Copy it to your home folder
on the lab machine, then run these two commands:

```bash
tar -xzf swarm-labkit.tar.gz -C ~
```

```bash
~/swarm-labkit/install.sh
```

The first unpacks the kit into `~/swarm-labkit`. The second sets up the
`swarm` command. If it tells you to do one more step (it will print two lines
for you to copy), do it, then check that everything works:

```bash
swarm --help
```

## Try the sample run

Open two terminals on the lab machine. In the first, start the viewer and
leave it running:

```bash
swarm serve
```

Open the address it prints, `http://localhost:8000/`, in your browser. (If
your browser is on a different computer from the lab machine, read "Seeing the
viewer from another computer" below first.) Under **My runs**, choose **Watch
your current run live**.

In the second terminal, run the sample:

```bash
~/swarm-labkit/sample/sample-run.sh
```

You should see one *orchestrator* (an agent that hands out work) start two
*subagents* (helper agents), send each one a *brief* (its instructions), and
get two results back. When it has finished you can replay it with the controls
at the bottom of the page.

## The labs

Each lab goes with one lesson. Watch the lesson in the viewer first, then do
the lab. Every lab has its own folder with a `README.md` to follow, and a
`check.sh` that tells you what is done and what is left.

| Lab | Folder | Goes with |
|---|---|---|
| 1. Overflow | `~/swarm-labkit/labs/01-overflow` | Lesson 1: Why subagents |
| 2. Write the brief | `~/swarm-labkit/labs/02-brief` | Lesson 2: The brief |
| 3. Return the summary | `~/swarm-labkit/labs/03-summary` | Lesson 3: Context isolation |
| 4. Serial versus parallel | `~/swarm-labkit/labs/04-parallel` | Lesson 4: Fan-out and fan-in |
| 5. Rewire the shape | `~/swarm-labkit/labs/05-shape` | Lesson 5: Pipeline or orchestrator |
| 6. Pass the baton | `~/swarm-labkit/labs/06-baton` | Lesson 6: Peer swarms and handoffs |
| 7. The race | `~/swarm-labkit/labs/07-race` | Lesson 7: Shared memory |
| 8. Break it, then fix it | `~/swarm-labkit/labs/08-failure` | Lesson 8: Failure and verification |
| 9. Count the cost | `~/swarm-labkit/labs/09-cost` | Lesson 9: Cost, and when not to |
| 10. Set the gate | `~/swarm-labkit/labs/10-gate` | Lesson 10: Rules and the gate |
| Capstone: Design a swarm | `~/swarm-labkit/labs/capstone` | All ten lessons |

Every lab except lab 10 also has a coded version, a Jupyter notebook, for
learners who want to see the same thing as Python. They are an extra and need Jupyter: see
`~/swarm-labkit/notebooks/README.md`.

To start a lab, go to its folder and read its README:

```bash
cd ~/swarm-labkit/labs/01-overflow
```

```bash
less README.md
```

In `less`, the arrow keys scroll and `q` leaves.

From lab 2 on, some steps change a file with the text editor `vi`. Lab 2's
README has a short box on how to use it.

The lab scripts pause for a second between steps so you can follow along in
the viewer. Unpacking the lab kit again puts the lab files back as they were,
but keeps the files you made yourself, such as your `predict.txt` and
`explain.txt` answers.

## Seeing the viewer from another computer

`swarm serve` only answers requests that come from the lab machine itself.
That is the safe choice, and it means a browser on your own laptop cannot
reach it directly. There are two ways round this. Use the first if you can.

### Option 1: SSH port forwarding (recommended)

*Port forwarding* makes an address on your own computer lead, through your
SSH connection, to the lab machine. Nothing is opened to the network.

On **your own computer**, connect to the lab machine like this, using your
own user name and the lab machine's name or address:

```bash
ssh -L 8000:localhost:8000 your-name@lab-machine
```

Then, in that SSH session, run `swarm serve`, and open
`http://localhost:8000/` in the browser on your own computer. Keep the SSH
session open while you work.

### Option 2: open the port with firewall-cmd

Use this only if port forwarding is not possible. It lets every computer on
the same network reach the viewer and see your runs. It needs an administrator
(root) on the lab machine, so your instructor may have to do the first step.

1. An administrator opens port 8000 in the firewall until the next restart:

   ```bash
   sudo firewall-cmd --add-port=8000/tcp
   ```

2. You start the viewer so that other computers can reach it:

   ```bash
   swarm serve --all-interfaces
   ```

3. In your browser, open `http://LAB-MACHINE:8000/`, with the lab machine's
   name or address in place of `LAB-MACHINE`.

When you have finished, an administrator can close the port again:

```bash
sudo firewall-cmd --remove-port=8000/tcp
```

If port 8000 is already taken, pick another with `swarm serve --port 8001`
and use that number everywhere above.

## The swarm command

The lab scripts call these for you. You can also type them yourself.

| Command | What it records |
|---|---|
| `swarm new my-run` | Starts a run called `my-run` and makes it the current run. Add `--replace` to start an existing run again. |
| `swarm spawn lead --orchestrator` | An agent called `lead` starts. An *orchestrator* is an agent that hands out work to others. |
| `swarm spawn worker-1 --parent lead --budget 200` | A *subagent* of `lead` starts. Its *context window*, the text it can hold at once, fits 200 words. |
| `swarm brief worker-1 brief.txt` | The parent sends `worker-1` a *brief*: the text in `brief.txt`. |
| `swarm read worker-1 notes.txt` | `worker-1` reads `notes.txt` into its own context window. |
| `swarm status worker-1 working` | `worker-1` is `working`, `waiting` or `idle`. (`swarm show` also says `done` or `error` once an agent has finished.) |
| `swarm result worker-1 out.txt` | `worker-1` sends the text in `out.txt` back to its parent. |
| `swarm finish worker-1` | `worker-1` is done. Add `--failed` if it stopped with an error. |
| `swarm message peer-1 peer-2 note.txt` | `peer-1` sends `peer-2` a message: the text in `note.txt`. Neither has to be the other's parent. |
| `swarm handoff peer-2 --from peer-1` | `peer-1` hands the *baton* to `peer-2`, which is now in charge. Leave out `--from` when the baton starts there. |
| `swarm note worker-1 findings` | `worker-1` writes the note called `findings` to *shared memory*, a notebook the whole team can use. |
| `swarm recall lead findings notes.txt` | `lead` reads the note called `findings` from shared memory. The file holds the note's text, so its words can be counted. |
| `swarm conflict worker-1 worker-2 findings` | Both workers wrote the note `findings` at the same moment, and their writes collided. |
| `swarm tool worker-1 search` | `worker-1` uses a tool called `search`. |
| `swarm fail worker-1` | `worker-1` fails. |
| `swarm retry worker-1 1` | `worker-1` is asked to try again. The number counts the retries. |
| `swarm runs` | Lists your runs. |
| `swarm show` | Prints a table for the current run: each agent, how many tokens it holds, its budget and its status. Add a run's name, as in `swarm show my-run`, to see a different run. |
| `swarm report` | Says how the current run went: what failed, how often each tool was used, which were slow, and how long each agent worked. Add a run's name to see a different run. Made for sessions recorded from Claude Code; a lab run has no tool times. The viewer shows the same report: press Report. |
| `swarm check plan.json` | Checks a plan file and explains any problems. |
| `swarm run plan.json` | Runs a plan file: starts its agents and records what they do. If a run with the plan's name already exists, it is started again from nothing. |
| `swarm serve` | Starts the viewer. |

Where a command takes a file, a single dash `-` means "read from a pipe", for
example `wc -l notes.txt | swarm result worker-1 -`.

**Tokens are words.** Real agents measure text in *tokens*. In the labs one
token is one word, so `swarm` counts the words in every brief, result and file
an agent reads.

Events go to the current run. To send them to a different run, set
`SWARM_RUN`, for example `export SWARM_RUN=my-run`.

## Plan files

A *plan file* describes a team: who is on it, how much each agent can hold,
what each one does, and how results move between them. It is written in JSON,
a common way of writing lists and settings as plain text.

```json
{
  "run": "my-run",
  "shape": "pipeline",
  "input": "data/log.txt",
  "agents": [
    {"name": "finder", "budget": 600, "command": "grep ERROR", "brief": "briefs/finder.txt"},
    {"name": "counter", "budget": 100, "command": "wc -l"}
  ],
  "verify": {"name": "checker", "budget": 100, "command": "grep -q '[0-9]'"}
}
```

| Part | What it means |
|---|---|
| `run` | The name of the run the plan makes. |
| `shape` | `pipeline`: each agent passes its result straight to the next. `orchestrator`: the first agent is in charge, hands each worker its part and gets every result back. |
| `input` | The file the first working agent reads. |
| `name`, `budget` | What an agent is called, and how many words it can hold. If it is given more, `swarm run` and `swarm show` say that it is over budget. |
| `command` | What a working agent does: a shell command that reads what the agent is given and prints its result. |
| `brief` | Optional. A file with the agent's brief. Its words count against the budget. A worker with no brief file gets a standard one of 11 words from its orchestrator. |
| `orchestrator` | `true` for the agent in charge. It has no command. |
| `verify` | Optional. A separate agent that checks the final result. Its command must end with *exit code* 0 if the result passes, and any other number if it does not. (An exit code is the number every command leaves behind to say how it went. Lab 8 explains it.) |
| `parent` | Only in plans with no shape, such as the sample's: the agent that started this one. |

File paths in a plan start from the folder the plan is in.

Check a plan before you run it. It looks for mistakes in how the plan is
written, such as a missing comma, a name used twice or a command that does
not exist. Each problem it finds names the line and says how to fix it. It
cannot tell whether the agents are in a sensible order: running the plan
shows that.

```bash
swarm check plan.json
```

Then run it. The final result is printed, and also saved in a `work` folder
next to the plan:

```bash
swarm run plan.json
```

Labs 5 and the capstone use plan files. The sample has a smaller plan with no
shape, which lists a team without running it.
