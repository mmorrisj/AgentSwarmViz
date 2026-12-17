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

To start a lab, go to its folder and read its README:

```bash
cd ~/swarm-labkit/labs/01-overflow
```

```bash
less README.md
```

In `less`, the arrow keys scroll and `q` leaves.

The lab scripts pause for a second between steps so you can follow along in
the viewer. Unpacking the lab kit again puts the lab files back as they were,
but keeps your `predict.txt` and `explain.txt` answers.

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
| `swarm runs` | Lists your runs. |
| `swarm show` | Prints a table for a run: each agent, how many tokens it holds, its budget and its status. |
| `swarm check plan.json` | Checks a plan file and explains any problems. |
| `swarm serve` | Starts the viewer. |

Where a command takes a file, a single dash `-` means "read from a pipe", for
example `wc -l notes.txt | swarm result worker-1 -`.

**Tokens are words.** Real agents measure text in *tokens*. In the labs one
token is one word, so `swarm` counts the words in every brief, result and file
an agent reads.

Events go to the current run. To send them to a different run, set
`SWARM_RUN`, for example `export SWARM_RUN=my-run`.

## Plan files

A *plan file* describes a team: who is on it, who started whom, how much each
agent can hold, and which brief each one gets. It is written in JSON, a
common way of writing lists and settings as plain text.

```json
{
  "run": "sample",
  "agents": [
    {"name": "lead", "orchestrator": true, "budget": 300},
    {"name": "worker-1", "parent": "lead", "budget": 200, "brief": "briefs/worker-1.txt"}
  ]
}
```

Check a plan before you use it:

```bash
swarm check plan.json
```

Each problem it finds names the line and says how to fix it.
