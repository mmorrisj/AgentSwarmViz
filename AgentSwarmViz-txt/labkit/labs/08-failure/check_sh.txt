#!/usr/bin/env bash
# Tells you whether lab 8 is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

fresh="To start again from a fresh copy, run: cp team-start.sh my-team.sh"

check_note predict.txt "your prediction" "See step 1 in README.md."

# How many events of one kind a run has, for example: count lab8-once failure
count() { grep -c "\"type\":\"$2\"" "$(run_file "$1")"; }

if [ ! -f my-team.sh ]; then
  todo "There is no my-team.sh yet. Make it with: cp team-start.sh my-team.sh"
elif ! bash -n my-team.sh 2> /dev/null; then
  todo "my-team.sh has a slip that stops Bash from reading it, so it cannot run. Check that your loop has all three lines: the one that starts with for, the middle one, and a last line that says only: done   $fresh"
fi

if ! has_run lab8-denied; then
  todo "You have not yet seen what happens when the worker may not be run. Run: chmod -x worker.sh   then: ./my-team.sh denied"
elif [ "$(count lab8-denied failure)" -eq 0 ] || [ "$(count lab8-denied context_changed)" -gt 0 ]; then
  todo "In the run lab8-denied the worker was allowed to run. Take away its permission first with: chmod -x worker.sh   then run: ./my-team.sh denied"
else
  ok "You took away the worker's permission to run and saw exit code 126."
fi

if has_run lab8-denied && [ ! -x worker.sh ]; then
  todo "worker.sh still may not be run. Give its permission back with: chmod +x worker.sh"
fi

if ! has_run lab8-once; then
  todo "The worker has not had its single try yet. Run: ./my-team.sh once"
elif [ "$(count lab8-once context_changed)" -eq 0 ]; then
  todo "In the run lab8-once the worker still was not allowed to run. Give its permission back with: chmod +x worker.sh   then run: ./my-team.sh once"
elif [ "$(count lab8-once failure)" -ne 1 ] || [ "$(count lab8-once retry)" -ne 0 ]; then
  todo "The run lab8-once should be one try that fails with exit code 1. Make sure worker.sh may be run (chmod +x worker.sh) and that my-team.sh is a fresh copy (cp team-start.sh my-team.sh), then run: ./my-team.sh once"
else
  ok "With one try, the worker failed with exit code 1 and the team had no answer."
fi

if ! has_run lab8-retry; then
  todo "The retry loop has not been run yet. Add it to my-team.sh (step 9 in README.md), then run: ./my-team.sh retry"
elif [ "$(count lab8-retry retry)" -eq 0 ] && [ "$(count lab8-retry failure)" -gt 1 ]; then
  todo "In the run lab8-retry every try was called try 1. The middle line of your loop should say  try_worker \"\$try\" && break  with \"\$try\" where the 1 used to be. Fix my-team.sh, then run: ./my-team.sh retry"
elif [ "$(count lab8-retry retry)" -eq 0 ]; then
  todo "In the run lab8-retry the worker still had only one try. Add the loop to my-team.sh (step 9 in README.md), then run: ./my-team.sh retry   $fresh"
elif [ "$(count lab8-retry result_returned)" -eq 0 ]; then
  todo "In the run lab8-retry the worker never sent an answer back. The loop should read:  for try in 1 2 3 4 5; do   then:  try_worker \"\$try\" && break   then:  done   Fix my-team.sh, then run: ./my-team.sh retry   $fresh"
else
  ok "With a retry loop, the worker's third try sent back an answer."
fi

if ! has_run lab8-checked; then
  todo "The checker has not been used yet. Add it to my-team.sh (step 13 in README.md), then run: ./my-team.sh checked"
elif [ -z "$(agent_fact lab8-checked checker status)" ] && grep -q 'checker\.sh' my-team.sh 2> /dev/null; then
  todo "In the run lab8-checked the checker did not join the team. The middle line of the loop should read:  try_worker \"\$try\" && ./checker.sh checker && break   Fix my-team.sh, then run: ./my-team.sh checked"
elif [ -z "$(agent_fact lab8-checked checker status)" ]; then
  todo "In the run lab8-checked there is no checker. Add it to the loop in my-team.sh (step 13 in README.md), then run: ./my-team.sh checked   $fresh"
elif [ "$(agent_fact lab8-checked checker status)" != "done" ] || [ "$(agent_fact lab8-checked lead status)" != "done" ]; then
  todo "In the run lab8-checked the checker never passed an answer. The middle line of the loop should read:  try_worker \"\$try\" && ./checker.sh checker && break   Fix my-team.sh, then run: ./my-team.sh checked   $fresh"
else
  ok "With a checker, the wrong answer was caught and the next try was right."
fi

check_note explain.txt "your explanation" "See the last step in README.md."
finish_check
