#!/usr/bin/env bash
# Tells you whether lab 3 is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

check_note predict.txt "your prediction" "See step 1 in README.md."

if [ -f work/report.txt ]; then
  ok "The worker has written its report."
else
  todo "The worker has not written its report yet. Run: ./make-report.sh"
fi

if ! has_run lab3-full; then
  todo "The whole report has not been sent back yet. Run: ./return.sh full"
elif [ "$(agent_fact lab3-full lead held)" -gt "$(agent_fact lab3-full lead budget)" ]; then
  ok "You sent back the whole report, and the lead went over its budget."
else
  todo "The run with the whole report looks unfinished. Run it again: ./return.sh full"
fi

if [ ! -f work/summary.txt ]; then
  todo "There is no summary yet. Put the last line of the report into work/summary.txt (step 8 in README.md)."
elif [ "$(wc -l < work/summary.txt)" -gt 3 ]; then
  todo "work/summary.txt has $(wc -l < work/summary.txt) lines, which is not much of a summary. Make it again with only the last line of the report."
elif ! wrote work/summary.txt 4; then
  todo "work/summary.txt is almost empty. Make it again with the last line of the report."
elif ! grep -q "problems found" work/summary.txt; then
  todo "work/summary.txt does not hold the worker's summary. The summary is the LAST line of the report, so use tail, not head (step 8 in README.md)."
else
  ok "You made a short summary in work/summary.txt."
fi

if [ ! -f work/summary.txt ]; then
  :   # nothing to send back yet; the step above says what to do
elif ! has_run lab3-summary; then
  todo "The summary has not been sent back yet. Run: ./return.sh summary"
elif [ "$(agent_fact lab3-summary lead held)" -le "$(agent_fact lab3-summary lead budget)" ]; then
  ok "You sent back only the summary, and the lead stayed inside its budget."
else
  todo "The lead still went over its budget. Make work/summary.txt shorter, then run: ./return.sh summary"
fi

check_note explain.txt "your explanation" "See the last step in README.md."
finish_check
