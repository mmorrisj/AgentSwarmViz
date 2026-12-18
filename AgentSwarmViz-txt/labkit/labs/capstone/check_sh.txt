#!/usr/bin/env bash
# Tells you whether the capstone is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

check_note predict.txt "which shape you chose and why" "See step 1 in README.md."

# One line for each working agent in plan.json: its name, then its brief file (or - if it has none).
workers() {
  python3 - << 'PY'
import json
plan = json.load(open("plan.json"))
for agent in plan["agents"]:
    if "command" in agent:
        print(agent["name"], agent.get("brief", "-"))
PY
}
# The first agent whose brief is missing one of the three parts from lab 2, and what is missing.
weak_brief() {
  workers | while read -r name brief; do
    if [ "$brief" = "-" ]; then
      echo "$name has no brief. Write one, and add \"brief\": \"briefs/$name.txt\" to its line in plan.json."
      break
    fi
    if has_dots "$brief"; then
      echo "The brief $brief still has ... in it. Put your own words in place of the dots."
      break
    fi
    for part in "Goal" "Input" "Expected output"; do
      if ! grep -i -q "^ *$part *: *[^ ]" "$brief"; then
        echo "The brief $brief has no line that starts with  $part:  followed by some words."
        break 2
      fi
    done
  done
}
# The first agent in a run that held more than its budget.
over_budget() { swarm show "$1" --plain | awk -F'\t' '$1 == "agent" && $5 > $4 { print $2 " held " $5 " tokens but its budget is " $4; exit }'; }

run="$(sed -n 's/.*"run" *: *"\([^"]*\)".*/\1/p' plan.json 2> /dev/null | head -n 1)"

if [ ! -f plan.json ]; then
  todo "There is no plan.json yet. Make it with: cp plan-start.json plan.json   Then fill it in (step 5 in README.md)."
elif grep -q '"\.\.\."' plan.json; then
  todo "plan.json still has ... in it. Line $(grep -n '"\.\.\."' plan.json | head -n 1 | cut -d: -f1) is the first place. Put your own choice there (step 5 in README.md)."
elif ! swarm check plan.json > /dev/null 2>&1; then
  todo "plan.json has a problem. Run: swarm check plan.json   It names the line and says how to fix it."
elif ! grep -q '"shape"' plan.json; then
  todo "plan.json has no shape. Add a line like  \"shape\": \"pipeline\",  or  \"shape\": \"orchestrator\",  near the top."
elif [ "$(workers | wc -l)" -lt 2 ]; then
  todo "Your plan has only one working agent. This is a job for a team: split it between at least two agents, each with its own command."
elif ! grep -q '"verify"' plan.json; then
  todo "Your plan has no verify step, so nobody checks the report. Add the \"verify\" line from plan-start.json and give it the checking tool as its command."
elif ! sed -n '/"verify"/,$p' plan.json | grep -q 'check-report\.sh'; then
  todo "The verify step in plan.json does not use the checking tool. Give it this command: \"command\": \"tools/check-report.sh\""
elif [ -n "$(weak_brief)" ]; then
  todo "$(weak_brief) See step 6 in README.md."
elif ! has_run "$run"; then
  todo "Your plan has not been run yet. Run: swarm run plan.json"
elif [ "$(swarm show "$run" --plain | awk -F'\t' '$1 == "agent" && $6 != "done"' | wc -l)" -gt 0 ]; then
  todo "The last run of your plan did not finish well. Run it again and read what it prints: swarm run plan.json   Check that each agent has the right tool and that they are in the right order."
elif [ -n "$(over_budget "$run")" ]; then
  todo "In your last run, $(over_budget "$run"). Give it a bigger budget in plan.json, or put less in front of it, then run: swarm run plan.json"
else
  ok "Your team ran, stayed within its budgets, and the checker passed the report."
fi

check_note present.txt "your presentation" "See step 10 in README.md."
finish_check
