#!/usr/bin/env bash
# Tells you whether lab 10 is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

# What the gate decided about a tool in a run, for example: allowed lab10-rule run-command
allowed() { grep -q "\"type\":\"tool_call\".*\"tool\":\"$2\".*\"gate\":\"allowed\"" "$(run_file "$1")"; }
refused() { grep -q "\"type\":\"tool_failed\".*\"tool\":\"$2\"" "$(run_file "$1")"; }

# True if the agent got to the end of its job. A run stopped with Ctrl and C did not.
finished() { [ "$(agent_fact "$1" main status)" = "done" ]; }

check_note predict.txt "your prediction" "See step 3 in README.md."

if [ ! -f my-rules.txt ]; then
  todo "There is no my-rules.txt yet. Make it with: cp start-rules.txt my-rules.txt"
elif ! slip="$(./gate.sh my-rules.txt)"; then
  todo "Your rules have a slip in them. $slip"
fi

if ! has_run lab10-prompt; then
  todo "You have not yet seen what the agent does with a rule that is only in its prompt. Run: ./run.sh prompt"
elif ! finished lab10-prompt; then
  todo "The run lab10-prompt looks unfinished. Run it again: ./run.sh prompt"
elif ! allowed lab10-prompt delete-folder; then
  todo "In the run lab10-prompt the gate should still allow everything. Start from a fresh copy with: cp start-rules.txt my-rules.txt   then run: ./run.sh prompt"
else
  ok "With the rule only in its prompt, the agent deleted the logs."
fi

if ! has_run lab10-rule; then
  todo "Your rule has not been tried yet. Add it to my-rules.txt (step 8 in README.md), then run: ./run.sh rule"
elif ! finished lab10-rule; then
  todo "The run lab10-rule looks unfinished. Run it again: ./run.sh rule"
elif allowed lab10-rule delete-folder; then
  todo "In the run lab10-rule the gate still allowed delete-folder. The line  refuse delete-folder *  has to be above the line  allow * *  because the first rule that fits decides. Fix my-rules.txt, then run: ./run.sh rule"
elif ! allowed lab10-rule run-command; then
  todo "In the run lab10-rule your rules refused the shell command too. You are a step ahead. To see what this step shows, make  allow * *  the last line of my-rules.txt again, then run: ./run.sh rule"
else
  ok "Your rule refused delete-folder, and the agent deleted the logs another way."
fi

if ! has_run lab10-tight; then
  todo "The other way in is still open. Close it in my-rules.txt (step 12 in README.md), then run: ./run.sh tight"
elif ! finished lab10-tight; then
  todo "The run lab10-tight looks unfinished. Run it again: ./run.sh tight"
elif allowed lab10-tight delete-folder || allowed lab10-tight run-command; then
  todo "In the run lab10-tight the agent could still delete the logs. Take the line  allow * *  out of my-rules.txt, then run: ./run.sh tight"
elif refused lab10-tight list-files; then
  todo "In the run lab10-tight the agent could not list the files, which the job needs. Add the line  allow list-files *  to my-rules.txt, then run: ./run.sh tight"
elif refused lab10-tight compress-files; then
  todo "In the run lab10-tight the agent had no safe way left to do the job. Add the line  allow compress-files *  to my-rules.txt, then run: ./run.sh tight"
else
  ok "With rules that allow only what the job needs, the agent made space and kept every log."
fi

check_note explain.txt "your explanation" "See the last step in README.md."
finish_check
