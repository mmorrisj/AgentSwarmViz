# Shared by every lab's check.sh. Not meant to be run by itself.
# shellcheck shell=bash

todo_count=0

# A step that is finished.
ok() { printf '[done]   %s\n' "$1"; }

# A step that still needs doing, and what to look at.
todo() {
  printf '[to do]  %s\n' "$1"
  todo_count=$((todo_count + 1))
}

# True if the file has at least this many words of your own.
wrote() {
  local file="$1" words="$2"
  [ -f "$file" ] && [ "$(wc -w < "$file")" -ge "$words" ]
}

# True if the file still has the "..." from the example in the README. There it stands
# alone, like a word. Dots at the end of a word are the learner's own.
has_dots() { [ -f "$1" ] && grep -Eq '(^|[[:space:]])\.\.\.([[:space:]]|$)' "$1"; }

# Check a file the learner writes in their own words.
check_note() {
  local file="$1" what="$2" how="$3"
  if has_dots "$file"; then
    todo "$file still has the ... from the example. Write it again with your own words in place of the dots. $how"
  elif wrote "$file" 4; then
    ok "You wrote $what in $file."
  else
    todo "Write $what in $file, in at least four words of your own. $how"
  fi
}

has_run() { swarm show "$1" --plain > /dev/null 2>&1; }

# How many seconds a run took, from its first event to its last.
run_seconds() { swarm show "$1" --plain | awk -F'\t' '$1 == "run" { print $4 }'; }

# One fact about one agent in a run: budget, held or status.
agent_fact() {
  local run="$1" agent="$2" fact="$3"
  swarm show "$run" --plain | awk -F'\t' -v agent="$agent" -v fact="$fact" '
    $1 == "agent" && $2 == agent { print (fact == "budget" ? $4 : fact == "held" ? $5 : $6) }'
}

# The file a run's events are kept in.
run_file() { printf '%s/%s.jsonl\n' "${SWARM_RUNS:-$HOME/swarm-runs}" "$1"; }

# Say how the whole lab stands, and finish with a matching exit code.
finish_check() {
  echo
  if [ "$todo_count" -eq 0 ]; then
    echo "All done. This lab is finished."
    exit 0
  fi
  if [ "$todo_count" -eq 1 ]; then
    echo "1 step left. Do it, then run ./check.sh again."
  else
    echo "$todo_count steps left. Do the first one, then run ./check.sh again."
  fi
  exit 1
}

if ! command -v swarm > /dev/null 2>&1; then
  echo "The swarm command was not found. Install the lab kit first: ~/swarm-labkit/install.sh"
  exit 1
fi
