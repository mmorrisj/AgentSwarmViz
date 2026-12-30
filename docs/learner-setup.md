# Getting set up

This page gets you ready for the lessons and labs. It takes about fifteen
minutes. You do it once.

You do not need the internet or an administrator password for any of it.

## What you need

- Your lab machine (it runs Rocky Linux 9) and a way to type commands on it.
  The window you type commands into is called a *terminal*.
- A web browser, either on the lab machine or on your own computer.
- One file from your instructor: `swarm-labkit.tar.gz`. This is the *lab
  kit*. It should be in your home folder on the lab machine.

To check that the file is there, type this in a terminal and press Enter:

```bash
ls ~/swarm-labkit.tar.gz
```

If it answers with the file's name, you are ready. If it says "No such file",
ask your instructor.

## Step 1: Install the lab kit

Run these two commands, one at a time:

```bash
tar -xzf ~/swarm-labkit.tar.gz -C ~
```

```bash
~/swarm-labkit/install.sh
```

The first unpacks the kit into a folder called `swarm-labkit` in your home
folder. The second sets up a command called `swarm`, which the labs use.

Read what the second command prints. If it says **One more step**, it will
show two lines. Copy each one into the terminal and press Enter. You only
ever need to do this once.

Now check that it worked:

```bash
swarm --help
```

You should see a list of things `swarm` can do. If you see `command not
found`, do the "one more step" lines again:

```bash
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc
```

```bash
source ~/.bashrc
```

## Step 2: Start the viewer

The *viewer* is a web page that shows the lessons and draws your lab work.
Start it with:

```bash
swarm serve
```

Leave this terminal alone while you work. The viewer stops when you close it
or press Ctrl and C together.

Now open the viewer in a browser:

- **If your browser is on the lab machine**, open `http://localhost:8000/`.
- **If your browser is on your own computer**, you first need to connect the
  two. Stop the viewer (Ctrl and C), and on your own computer connect to the
  lab machine like this, with your own user name and the lab machine's name:

  ```bash
  ssh -L 8000:localhost:8000 your-name@lab-machine
  ```

  Then run `swarm serve` in that connection, and open
  `http://localhost:8000/` in the browser on your own computer. Keep the
  connection open while you work.

You should see a page titled **Subagents and agent swarms**, with a list of
lessons.

## Step 3: Try the sample

Open a **second** terminal on the lab machine. You will use this one for the
labs, while the first keeps the viewer running.

In the viewer, under **My runs**, choose **Watch your current run live**.

In the second terminal, run:

```bash
~/swarm-labkit/sample/sample-run.sh
```

Watch the viewer. You should see one large sphere start two smaller ones,
send each a document, and get two blocks back. Lesson 0 explains what each of
those means.

If you saw that, you are set up.

## Using the viewer

| To do this | Do this |
|---|---|
| See what is happening now | Read the caption at the top of the page. |
| Play or pause | Press the space bar, or use the button at the bottom. |
| Play one step of a lesson and stop | Press the right arrow key, or **Next**. Press it again for the next step. If the lesson is already playing, this plays the next step and stops there. |
| Answer a question in a lesson | Choose what you think will happen, and the lesson plays on to show you. A wrong guess is fine: nothing is marked or saved. To go on without choosing, press **Play** or **Next**. |
| Go back a step | Press the left arrow key, or **Previous**. |
| Move through your own run | The same keys move to the next or previous event. |
| Look around | Drag the picture. Scroll to move closer or further away. |
| Get the normal view back | Choose **Recentre view**. |
| Know what FAN-OUT and FAN-IN mean, above the caption of a run | Fan-out: an agent starts subagents and hands out the work. Fan-in: their results come back. Lesson 4 shows both. |
| See what a shape means | Look at the legend in the corner, or hold the pointer over an agent. |

**If the picture is slow or jerky**, tick **Low-effects mode** in the
top-left corner. The picture becomes plainer, and nothing you need is lost.
The viewer turns this on by itself if it notices it is running slowly.

**If movement on screen bothers you**, turn on your computer's "reduce
motion" setting. The viewer then stops moving things about: they fade out in
one place and in at the next, and the view stays still.

## Doing a lab

Watch the lesson first. Its last card tells you which lab goes with it. Then,
in your second terminal, go to that lab's folder and read its instructions.
For lab 1:

```bash
cd ~/swarm-labkit/labs/01-overflow
```

```bash
less README.md
```

In `less`, the arrow keys scroll and `q` leaves.

At any point in a lab, this tells you what you have done and what to do next:

```bash
./check.sh
```

## Editing files with vi

From lab 2 on, some steps ask you to change a file. The labs use the text
editor `vi`, which every lab machine has. Open a file with `vi` and its name,
for example `vi brief.txt`.

vi has two modes. When it opens, keys are *commands*, not text, so typing a
word does not put it in the file.

| To do this | Press |
|---|---|
| Move around | The arrow keys. The mouse does not work in vi. |
| Start typing at the end of the line | `A` (capital A). The bottom line says `-- INSERT --`. |
| Start typing just before the cursor | `i` |
| Delete the letter before the cursor, while typing | `Backspace` |
| Start a new line, while typing | `Enter` |
| Copy a whole line, and paste it below | `Esc`, then `yy`, then `p` |
| Delete a whole line | `Esc`, then `dd` |
| Stop typing | `Esc` |
| Save and leave | `Esc`, then type `:wq` and press `Enter` |
| Leave without saving | `Esc`, then type `:q!` and press `Enter` |
| Undo the last change | `Esc`, then `u` |

If vi opens with a message about a *swap file*, a copy was left behind when vi
last closed without saving. Press `e` to edit the file anyway. The message comes
back each time until the copy is gone. If vi offers `(D)elete it`, and the file
is not open in another terminal, press `d` instead.

## If something goes wrong

| What you see | What to do |
|---|---|
| `swarm: command not found` | Do the two "one more step" lines in step 1 again. |
| `No such file or directory` when you run a lab's script | You are in another folder. Go to the lab's folder first, for example `cd ~/swarm-labkit/labs/01-overflow`, then try again. |
| The terminal shows only `>` and does nothing | It is waiting for the closing quote `"` of what you typed. Press Ctrl and C together, then type the command again with a quote at both ends. |
| `Port 8000 is already in use` when you start the viewer | The viewer is already running in another terminal. Use that one. If you cannot find it, run `swarm serve --port 8001` and use 8001 in place of 8000 in the address. |
| The browser says it cannot connect | Check that the terminal running `swarm serve` is still open. If your browser is on your own computer, check that your `ssh -L` connection is still open. |
| The viewer shows no run | Choose **Watch your current run live** under **My runs**, then run the lab step again. |
| Typing in vi does strange things, or nothing appears | You are not in insert mode. Press `Esc`, then `i`, and type again. If the file is in a mess, press `Esc`, type `:q!` and press `Enter` to leave without saving. |
| A lab file is in a mess and you want to start over | Run the `tar` command from step 1 again. It puts the lab files back as they were. Files you made yourself, such as your answers, are kept. |
| Anything else | Run `./check.sh` in the lab folder, read what it says, and if that does not help, ask your instructor. |
