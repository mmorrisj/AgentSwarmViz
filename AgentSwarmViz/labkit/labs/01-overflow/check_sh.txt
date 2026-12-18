#!/usr/bin/env bash
# Tells you whether lab 1 is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

check_note predict.txt "your prediction" "See step 4 in README.md."

if ! has_run lab1-solo; then
  todo "The single agent has not run yet. Run: ./solo.sh"
elif [ "$(agent_fact lab1-solo solo held)" -gt "$(agent_fact lab1-solo solo budget)" ]; then
  ok "You ran the single agent, and it went over its budget."
else
  todo "The single agent's run looks unfinished. Run it again: ./solo.sh"
fi

if ! has_run lab1-team; then
  todo "The team has not run yet. Run: ./team.sh"
elif [ "$(agent_fact lab1-team lead status)" = "done" ]; then
  ok "You ran the team, and it got the right answer."
else
  todo "The team's run looks unfinished. Run it again: ./team.sh"
fi

check_note explain.txt "your explanation" "See the last step in README.md."
finish_check
