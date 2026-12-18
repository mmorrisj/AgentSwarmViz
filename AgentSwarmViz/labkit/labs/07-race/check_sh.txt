#!/usr/bin/env bash
# Tells you whether lab 7 is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

check_note predict.txt "your prediction" "See step 1 in README.md."

# How many whole lines a run left in the notes file, out of ten.
whole_lines() { grep -c -x 'worker-[12] finding [1-5]: checked and fine' "work/notes-$1.txt"; }

if ! has_run lab7-race || [ ! -f work/notes-race.txt ]; then
  todo "The two workers have not raced yet. Run: ./run.sh race"
elif [ "$(whole_lines race)" -eq 10 ]; then
  todo "The race run left all ten lines whole, which should not happen with writer.sh as it came. Put it back by unpacking the lab kit again (see ~/swarm-labkit/README.md), then run: ./run.sh race"
else
  ok "Without a lock, only $(whole_lines race) of the 10 lines came out whole."
fi

if [ ! -f writer-locked.sh ]; then
  todo "There is no writer-locked.sh yet. Make it with: cp writer.sh writer-locked.sh   Then add the lock (step 6 in README.md)."
elif ! grep -q 'flock' writer-locked.sh; then
  todo "writer-locked.sh does not use flock yet. Open it and put  flock work/notes.lock  in front of  ./write-line.sh  (step 6 in README.md)."
elif ! has_run lab7-locked || [ ! -f work/notes-locked.txt ]; then
  todo "The workers have not run with the lock yet. Run: ./run.sh locked"
elif [ "$(agent_fact lab7-locked lead status)" = "idle" ] || [ "$(agent_fact lab7-locked lead status)" = "waiting" ]; then
  todo "The last locked run stopped before its end. Read the error it printed. To start again from a fresh copy, run: cp writer.sh writer-locked.sh   Then add the lock again (step 6 in README.md)."
elif [ "$(whole_lines locked)" -ne 10 ]; then
  todo "With your writer-locked.sh, only $(whole_lines locked) of the 10 lines came out whole. The line should read:  flock work/notes.lock ./write-line.sh \"\$name\" \"\$number\"   Fix it, then run: ./run.sh locked"
else
  ok "With the lock, all 10 lines came out whole."
fi

check_note explain.txt "your explanation" "See the last step in README.md."
finish_check
