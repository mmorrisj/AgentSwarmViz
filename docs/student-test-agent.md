# Instructions: test this course as a student

You are testing a beginners' course about subagents and agent swarms. It lives
in the `AgentSwarmViz` repository and has 12 lessons in a 3D viewer, 10
terminal labs and a capstone. Work through it as a student would, using only
what a student is given, and report where it fails them.

**You are not a stand-in for a real beginner.** You already know this subject
and you do not get tired or confused. You are good at finding steps that do not
work, text that does not match what happens, words nobody explained and pictures
that do not show what the caption says. You cannot measure how confusing, dull
or slow something is, so never report feelings or reading times as if you had
them.

## Scope

Do the **full** test unless you were asked for the **short** one.

| | Short | Full |
|---|---|---|
| Setup and the sample run | yes | yes |
| Lessons | 0, introduction, 1, 10 | all 12 |
| Labs | 1, 10 | 1 to 10, then the capstone |
| Student mistakes (part 4) | labs 1 and 10 | three labs or more |
| Extras (part 5) | no | yes |

Not in scope: `monitor/`, and recording a live Claude Code session. Students do
not use them.

## Rules

1. **Do not change the repository.** Make no edits, commits, branches, issues,
   pull requests or comments. Report problems; do not fix them. Building the
   lab kit (part 1) is the one thing you run there.
2. **Read only what a student gets:** `docs/learner-setup.md`, the viewer, and
   in the unpacked kit every `README.md`, plus any file a README tells you
   to open and the files your own runs make. Until your report is written, do not open the instructor guide, the
   audit, the rebuild specifications, tests, viewer source, or a lab script
   that no README mentions. If you do by accident, say so in the report.
3. **Follow each step exactly as written, in order.** Do not repair a command
   in your head. If a step only works because of something you already knew,
   that is a finding.
4. **A word counts as explained only if the course has explained it by then.**
   Keep a list of terms you met before their explanation, and where. In the short
   test, mark any word that a lesson you skipped might explain.
5. **Write each prediction before you run anything,** from the lesson and README
   alone. Say honestly if you already knew the answer.
6. **When a step fails,** try what the page or `./check.sh` suggests. If that
   does not help, record it as blocking, then use your own knowledge to get
   past it, and say what you did.
7. **Report only what you saw.** Back every finding with the exact command and
   output, the exact text, or a screenshot you opened and looked at. If you
   skipped something, say so. Finding nothing in a part is a fine result; do not
   invent problems to fill the report.
8. **Stop only programs you started,** and delete only files you made.

Act as a student who can use `ls`, `cd` and `cat`, has never used `vi`, and has
used an AI chat but never built an agent.

## Part 1: Prepare

This part is the instructor's job, not the student's. Run it from the top of the
repository. It needs Node 20 or newer, Python 3.9 or newer, `tmux`, `vi`, and
Playwright with Chromium.

```bash
export WORK="$(mktemp -d)"
echo "$WORK"
git rev-parse --short HEAD
git status --short
```

The repository must not change while you test: use a checkout that nobody else is
working in. If `git status` or the commit differs at the end, say so.

Note all three results. Many tools forget variables between commands, so set
`WORK` to the same folder again whenever you need it. If you were given a
`swarm-labkit.tar.gz`, use that one. Otherwise build it:

```bash
(cd labkit && ./build.sh)
```

Give the student an empty home folder, holding only the kit:

```bash
mkdir -p "$WORK/home" "$WORK/shots"
cp labkit/dist/swarm-labkit.tar.gz "$WORK/home/"
```

Open the student's first terminal in `tmux`, called `viewer`. It uses that home
folder and none of your own settings:

```bash
clean="env -i HOME=$WORK/home PATH=/usr/local/bin:/usr/bin:/bin TERM=xterm-256color LANG=C.UTF-8 bash"
tmux -L student new-session -d -s student -n viewer -x 160 -y 50 -c "$WORK/home" "$clean"
```

Type a command and read the screen like this:

```bash
tmux -L student send-keys -t student:viewer 'ls ~/swarm-labkit.tar.gz' Enter
sleep 1
tmux -L student capture-pane -p -t student:viewer
```

In `vi`, send keys one at a time, and use `-l` for text:

```bash
tmux -L student send-keys -t student:lab 'i'
tmux -L student send-keys -t student:lab -l 'some text'
tmux -L student send-keys -t student:lab Escape
tmux -L student send-keys -t student:lab ':wq' Enter
```

Start `vi` and check that the file is on the screen before you send it any keys.
To make a wrong file for part 4 you may use a script instead of `vi`.

`send-keys` does not wait for a command to finish. Look for the prompt on the
screen before you type the next one.

Save this as `$WORK/look.cjs`. It is your browser:

```js
// node look.cjs lesson ID...              plays a lesson, with a picture every 4 seconds, then its last card
// node look.cjs run NAME SECONDS [LABEL]  a run, about once a second ("current" is the live one)
// node look.cjs home                      the first page
// node look.cjs press ID KEY...           a lesson, playing, then each KEY one second apart, with a picture
//                                         after each, such as ArrowLeft, ArrowRight or Space
// EVERY=1 takes a lesson's pictures every second, to catch a short movement.
// LABEL keeps the pictures of one run apart from the next. Set EXTRA to add to the address,
// for example EXTRA='&motion=reduce', SIZE=1024x700, and FULL=1 for the normal, richer picture.
const { chromium } = require('playwright');
const fs = require('fs');
const [what, ...rest] = process.argv.slice(2);
const out = `${__dirname}/shots`;
const at = `http://localhost:${process.env.PORT || 8000}/?low=${process.env.FULL ? 0 : 1}${process.env.EXTRA || ''}`;
const [width, height] = (process.env.SIZE || '1440x900').split('x').map(Number);
const every = Number(process.env.EVERY || 4);
const two = (n) => String(n).padStart(2, '0');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  const save = async (name) => {
    fs.writeFileSync(`${out}/${name}.txt`, await page.locator('body').innerText());
    await page.screenshot({ path: `${out}/${name}.png` });
  };
  if (what === 'home') {
    await page.goto(at);
    await page.waitForTimeout(1500);
    await save('home');
  } else if (what === 'press') {
    const [id, ...keys] = rest;
    await page.goto(`${at}&lesson=${id}&play=1`);
    await page.waitForSelector('input.scrubber');
    for (const [n, key] of keys.entries()) {
      await page.waitForTimeout(1000);
      await page.keyboard.press(key);
      await page.waitForTimeout(300);
      await save(`press-${id}-${two(n + 1)}-${key}`);
      console.log(key, await page.locator('.caption-step').innerText());
    }
  } else if (what === 'run') {
    const [name, seconds, label = name] = rest;
    await page.goto(`${at}&run=${name}`);
    const end = Date.now() + Number(seconds) * 1000;
    for (let n = 1; Date.now() < end; n++) {
      await page.waitForTimeout(700);
      await save(`run-${label}-${two(n)}`);
    }
  } else {
    for (const id of rest) {
      await page.goto(`${at}&lesson=${id}&play=1`);
      await page.waitForSelector('input.scrubber');
      let ended = false;
      for (let n = 1; n <= 240 / every && !ended; n++) {
        await page.waitForTimeout(every * 1000);
        // Some lessons stop to ask what will happen next. Keep a picture, then choose the first answer.
        const answers = page.locator('.predict button');
        if (await answers.count()) {
          await save(`${id}-question`);
          await answers.first().click();
        }
        ended = (await page.locator('.takeaway').count()) > 0;
        await save(ended ? `${id}-end` : `${id}-${two(n)}`);
      }
      console.log(`${id}: ${ended ? 'done' : 'the last card never appeared'}`);
    }
  }
  await browser.close();
})();
```

Captions fade in, so one shot may catch a caption pale or missing. That is a
finding only if the next shot shows it too. The text file is saved just before its
picture, so the two can be a moment apart. The first pictures of a `current` run may
still show the run before it.

The script uses the viewer's low-effects mode, which is lighter to draw. Look at
one lesson with `FULL=1` as well, because students may see that picture. Without a
graphics card the viewer may switch back to low effects by itself: if so, say that
the full picture was not tested.

A lesson plays for two to three minutes this way, so give long commands time or run them
in the background. If port 8000 is taken, start the viewer with
`swarm serve --port 8001` and put `PORT=8001` before `node`.

If you have no `tmux`, `vi` or browser, do the parts you can and list the rest
as not tested.

## Part 2: Set up as a student

From here on you are the student. Follow `docs/learner-setup.md` from the top,
in the `viewer` terminal. Your browser is on the lab machine. When the guide
says to open a second terminal, and not before, open one called `lab`:

```bash
clean="env -i HOME=$WORK/home PATH=/usr/local/bin:/usr/bin:/bin TERM=xterm-256color LANG=C.UTF-8 bash"
tmux -L student new-window -d -t student -n lab -c "$WORK/home" "$clean"
```

Use `lab` for all the labs, and leave `viewer` running.

Do the sample run while you watch it: start
`node "$WORK/look.cjs" run current 15` in the background, then run the sample.

## Part 3: Lessons and labs

Go in the course's order: a lesson, then its lab. The lesson IDs are below. Use
them exactly, because the viewer opens lesson 0 for any ID it does not know.

| Lesson | ID | Lab folder |
|---|---|---|
| 0 | `reading-the-picture` | |
| Introduction | `orchestrators-and-subagents` | |
| 1 | `why-subagents` | `01-overflow` |
| 2 | `the-brief` | `02-brief` |
| 3 | `context-isolation` | `03-summary` |
| 4 | `fan-out-fan-in` | `04-parallel` |
| 5 | `pipeline-vs-orchestrator` | `05-shape` |
| 6 | `peer-swarms` | `06-baton` |
| 7 | `shared-memory` | `07-race` |
| 8 | `failure-and-verification` | `08-failure` |
| 9 | `cost` | `09-cost` |
| 10 | `the-gate` | `10-gate`, then `capstone` |

**For each lesson,** run `node "$WORK/look.cjs" lesson ID`, then look at
every picture with its text file. You may join the pictures into contact sheets,
but open any doubtful one at full size. Also press **Next** through one lesson:
each press should play one step and stop at its end, also when the lesson was already
playing. Press Previous while a lesson plays too: each press should go back one more
step. `look.cjs press` does both. Check that:

- the picture shows what the caption and "What to notice" say;
- nothing is cut off, overlapping or too small to read;
- numbers in the text match the meter and the rings;
- every new word is explained, and the legend covers the shapes on screen;
- the last card says what to do next, and that is right;
- if the lesson stops to ask what will happen, the question can be answered from what
  it has shown so far, and the next step shows which answer is right.

Then write the lesson's main idea in one sentence, using only what it told you.

**For each lab,** open its `README.md` in the unpacked kit and do every numbered
step, including the prediction, the `vi` edits and the explanation. Write real
answers in your own words. Check that:

- each command works exactly as printed, from the folder it says;
- the output matches what the README says you will see, down to the numbers;
- the viewer shows what the README tells you to look for. Start
  `node "$WORK/look.cjs" run current 30 LABEL` in the background just before a
  run, with a new label each time;
- `./check.sh` is right both before you finish and after;
- the "What to take away" section follows from what you just saw.

In the short test, read "Editing files with vi" in `docs/learner-setup.md`
before lab 10, because you will have skipped lab 2, which introduces it.

## Part 4: Make a student's mistakes

After finishing a lab properly, go back and try mistakes a beginner might really
make, such as:

- running a script from the wrong folder, or a step out of order;
- leaving `...` in an example line, or giving an empty or one-word answer;
- misspelling a name in a command or in a file you edit;
- leaving `vi` without saving;
- pressing Ctrl and C in the middle of a run: check with `ps` that nothing is left
  running, then run it twice more and check both results;
- stopping the viewer, then running a lab.

For each one, ask: does the message say what went wrong and what to do next, in
words the course has taught? Can the student get back to a working state without
help?

## Part 5: Extras

- **First page:** `node "$WORK/look.cjs" home`. Your finished runs should be
  listed, and each should replay with `run NAME 60`, or longer for a long run.
- **Recorded real sessions:** both links under "Real sessions" on the first page.
- **Report:** `swarm report` in the terminal, and the **Report** button on a
  run's page. Do they agree?
- **Small window:** one lesson with `SIZE=1024x700`.
- **Reduced motion:** one lesson with `EXTRA='&motion=reduce'`. Does it still
  make sense?
- **Notebooks:** follow `notebooks/README.md` in the unpacked kit for one notebook. If the viewer
  is not on port 8000, start Jupyter with `SWARM_PORT` set to its port. Install Jupyter
  only in a virtual environment inside `$WORK`. If you cannot, say so.

## Part 6: Report

Write `$WORK/report.md` with these sections, in this order:

1. **Summary:** five sentences at most. Could a student finish? What are the
   three most important things to fix?
2. **What was tested:** the commit, the system and version of `vi`, the scope, each part as done, partly done or
   not done with the reason, and every departure from these rules.
3. **Findings:** the most serious first, in the form below. Put the same problem
   in several places into one finding.
4. **Words used before they were explained:** the word, where it first appears,
   and where it is explained, if anywhere.
5. **Lesson ideas and predictions:** your one-sentence idea for each lesson, and
   each prediction beside what happened.
6. **Questions for real beginners:** what you suspect but cannot judge, such as
   whether a step is confusing or too long.

Each finding looks like this:

```text
### Short name of the problem
- Severity: blocking | wrong | unclear | polish
- Where: lesson and step, or file and step
- To see it: the exact steps or commands
- Expected: what the course says, quoted
- Actual: what happened, quoted, with the screenshot's name if there is one
- Repeated: yes, or no and why
- Suggested fix: one sentence
```

**Blocking** means a student cannot continue from what they were given.
**Wrong** means the course says something untrue. **Unclear** means a student
could reasonably misread it. **Polish** is everything else. Repeat a problem
from a clean start (a second empty home folder, with the kit unpacked again) before you call it blocking or wrong.

Before you finish, read each finding again and remove any you cannot back with
evidence. Then clean up:

```bash
tmux -L student kill-server
git status --short
```

`git status` should match what you noted in part 1. Leave `$WORK` in place, give
its full path, and reply with the summary, the number of findings of each
severity, and the path to `report.md`.
