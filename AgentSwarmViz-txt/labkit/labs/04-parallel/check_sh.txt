#!/usr/bin/env bash
# Tells you whether lab 4 is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

check_note predict.txt "your prediction" "See step 1 in README.md."

if has_run lab4-serial; then
  ok "You ran the three workers one after another. It took $(run_seconds lab4-serial) seconds."
else
  todo "The one-after-another run has not been made yet. Run: time ./serial.sh"
fi

# Line numbers in the run file, to see what happened in which order.
line_of() { grep -n "$1" "$(run_file lab4-parallel)" | "$2" -n 1 | cut -d: -f1; }

if ! has_run lab4-parallel; then
  todo "The same-time run has not been made yet. Edit parallel.sh (step 5 in README.md), then run: time ./parallel.sh"
elif [ -z "$(line_of '"agent_finished","agent":"lead"' head)" ]; then
  todo "parallel.sh stopped before it reached its end. Read the error it printed. To start again from a fresh copy, run: cp serial.sh parallel.sh   Then make the two changes in step 5 again."
elif [ "$(swarm show lab4-parallel --plain | awk -F'\t' '$1 == "agent" && $6 == "done"' | wc -l)" -lt 4 ] ||
     [ "$(line_of '"agent_finished","agent":"lead"' head)" -lt "$(line_of '"result_returned"' tail)" ]; then
  todo "In parallel.sh the lead finished before its workers did. Add a line that says only: wait  (after the three worker lines), then run: time ./parallel.sh"
elif has_run lab4-serial && awk -v p="$(run_seconds lab4-parallel)" -v s="$(run_seconds lab4-serial)" 'BEGIN { exit !(p < s * 0.7) }'; then
  ok "You ran the three workers at the same time. It took $(run_seconds lab4-parallel) seconds."
elif has_run lab4-serial; then
  todo "parallel.sh took about as long as serial.sh ($(run_seconds lab4-parallel) seconds), so the workers still ran one after another. Check that each of the three worker lines ends with a space and an &, then run: time ./parallel.sh"
fi

check_note explain.txt "your explanation" "See the last step in README.md."
finish_check
