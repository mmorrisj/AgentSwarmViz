# Lab 2: Write the brief

This lab goes with lesson 2, "The brief".

When an orchestrator hands work to a subagent, it sends a *brief*: a short
piece of text that says what to do. The subagent knows nothing else. It cannot
see what the orchestrator was thinking, and it cannot ask.

Here the orchestrator, called `lead`, needs one thing: **the number of words
in the file `data/meeting-notes.txt`, as a number and nothing else.** You will
send a subagent a vague brief and see what comes back, then write a good one.

**You will practise:** editing a file, and writing file paths.

## Before you start

Start the viewer and watch your current run, as in lab 1. Then go to this
lab's folder:

```bash
cd ~/swarm-labkit/labs/02-brief
```

## Predict

1. Read the starter brief:

   ```bash
   cat brief-vague.txt
   ```

2. The subagent will get only that sentence. What do you think it will send
   back? Write your guess:

   ```bash
   echo "I think the worker will ..." > predict.txt
   ```

## Do and watch

3. Send the vague brief, and watch the viewer:

   ```bash
   ./run.sh brief-vague.txt
   ```

4. Read what the worker printed. The lead wanted a count of words, but the
   brief never said so. The worker had to guess three things: which file to
   read, what to count, and what the answer should look like. Find its three
   guesses.

   In the viewer the worker has a check mark, because it did finish its job.
   The warning sign is on the lead, which did not get what it needed.

5. Look at what is in the `data` folder, so you know the exact name of the
   file the lead cares about:

   ```bash
   ls data
   ```

6. Open `brief.txt` in the text editor `vi`. This is the first lab that edits
   a file, so read the box "Using vi" below before you start:

   ```bash
   vi brief.txt
   ```

   The file has three labels. Leave the labels as they are, and write the rest
   of each line after the colon, on the same line. Use the arrow keys to move
   around; the mouse does not work in vi.

   - **Goal:** what to count. The worker is only a script, so say plainly
     whether it should count *words* or *lines*.
   - **Input:** the path of the file to read. A *path* says where a file is,
     for example `data/meeting-notes.txt` means the file `meeting-notes.txt`
     inside the folder `data`. It must be spelt exactly.
   - **Expected output:** what the answer should look like, for example
     `one number and nothing else`.

   > **Using vi.** vi has two modes. When it opens, keys are *commands*, not
   > text, so typing a word does not put it in the file.
   >
   > 1. Move to the line you want to change with the arrow keys.
   > 2. Press `A` (capital A) to start typing at the end of that line. This
   >    is *insert mode*, and the bottom line says `-- INSERT --`.
   >    (Lower-case `i` starts typing just before the cursor instead.)
   > 3. Type your text. `Backspace` deletes, and `Enter` starts a new
   >    line.
   > 4. Press `Esc` to stop typing. To change the next line, go back to step 1.
   > 5. Type `:wq` and press `Enter` to save and leave (`w` is write,
   >    `q` is quit).
   >
   > If something goes wrong, press `Esc`, type `:q!` and press `Enter`. That
   > leaves without saving, so you can open the file and try again. While not
   > typing, `u` undoes the last change, `dd` deletes a line, and `yy` then `p`
   > copies a line and pastes it below.

   Save the file and leave vi: press `Esc`, then type `:wq` and press `Enter`.

7. Send your brief, and watch the viewer:

   ```bash
   ./run.sh brief.txt
   ```

   If the worker still says it had to guess something, fix that line in
   `brief.txt` and run this step again. Keep going until the script says the
   answer is exactly what the lead needed.

## Explain

8. What did your brief tell the worker that the vague one did not? Write one
   sentence in your own words:

   ```bash
   echo "My brief told the worker ..." > explain.txt
   ```

## Check your work

```bash
./check.sh
```

## What to take away

The subagent was just as able both times. The only thing that changed was the
brief. A good brief says the goal, the input and what the answer should look
like, because the subagent will guess anything you leave out.
