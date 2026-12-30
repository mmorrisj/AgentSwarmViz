#!/usr/bin/env bash
# Lab 9: count the errors in some log files, with one agent or with a team.
#
#   ./run.sh small solo     one small file, one agent
#   ./run.sh small team     one small file, an orchestrator and two subagents
#   ./run.sh large solo     five big files, one agent
#   ./run.sh large team     five big files, an orchestrator and five subagents
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
kit="$(cd ../.. && pwd)"

# If you press Ctrl and C, stop the workers too. Programs started with & carry on otherwise.
trap 'kill $(jobs -p) 2> /dev/null; exit 130' INT TERM HUP

job="${1:-}" who="${2:-}"
case "$job $who" in
  "small solo" | "small team" | "large solo" | "large team") ;;
  *) echo "Say which job and who does it, for example:  ./run.sh small solo"
     echo "The job is small or large. It is done by solo or team."
     exit 1 ;;
esac

if [ "$job" = small ]; then
  files=(data/small.txt)
else
  files=(data/big-*.txt)
fi
budget=1000              # how many words each agent can hold at once
pause="${PAUSE:-1}"

swarm new "lab9-$job-$who" --replace
export SWARM_RUN="lab9-$job-$who"
mkdir -p work
truth="$(cat "${files[@]}" | grep -c ERROR || true)"

if [ "$who" = solo ]; then
  # One agent reads every file itself.
  swarm spawn solo --budget "$budget"
  swarm status solo working
  for file in "${files[@]}"; do
    swarm read solo "$file"
    sleep "$pause"
  done
  # An agent that has read more than it can hold loses the oldest words.
  answer="$(cat "${files[@]}" | tr -s '[:space:]' '\n' | tail -n "$budget" | grep -c '^ERROR$' || true)"
  if [ "$answer" -eq "$truth" ]; then swarm finish solo; else swarm finish solo --failed; fi
else
  # An orchestrator hands out the work. A big job is split, one file each.
  # A small job cannot be split, so one subagent counts and a second checks.
  swarm spawn lead --orchestrator --budget "$budget"
  swarm status lead working
  if [ "$job" = small ]; then
    jobs_to_do=(data/small.txt data/small.txt)
  else
    jobs_to_do=("${files[@]}")
  fi
  number=0
  for file in "${jobs_to_do[@]}"; do
    number=$((number + 1))
    swarm spawn "worker-$number" --parent lead --budget "$budget"
    echo "Count the lines that contain ERROR in $file and send me the number." | swarm brief "worker-$number" -
  done
  swarm status lead waiting
  number=0
  for file in "${jobs_to_do[@]}"; do
    number=$((number + 1))
    "$kit/agents/count-errors.sh" "worker-$number" "$file" "work/answer-$number.txt" &
  done
  wait
  swarm status lead working
  if [ "$job" = small ]; then
    answer="$(cat work/answer-1.txt)"       # both subagents counted the same file
  else
    answer="$(cat work/answer-*.txt | awk '{ sum += $1 } END { print sum }')"
  fi
  rm -f work/answer-*.txt
  swarm finish lead
fi

total="$(swarm show --plain | awk -F'\t' '$1 == "run" { print $5 }')"
echo
swarm show
echo
echo "Answer: $answer errors.   True answer: $truth errors."
echo "$job $who: $total tokens, answer $([ "$answer" -eq "$truth" ] && echo right || echo WRONG)" | tee "work/$job-$who.txt"
