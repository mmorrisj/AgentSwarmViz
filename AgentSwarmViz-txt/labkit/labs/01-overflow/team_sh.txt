#!/usr/bin/env bash
# Lab 1, second run: an orchestrator gives each log file to its own subagent.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
kit="$(cd ../.. && pwd)"

budget=1000              # every agent can hold this many words, the same as before
mkdir -p work

swarm new lab1-team --replace
export SWARM_RUN=lab1-team

swarm spawn lead --orchestrator --budget "$budget"
swarm status lead working

total=0
number=0
for file in data/log-*.txt; do
  number=$((number + 1))
  worker="worker-$number"

  # The lead starts a subagent and tells it what to do in a short brief.
  swarm spawn "$worker" --parent lead --budget "$budget"
  echo "Count the lines in $file that contain the word ERROR. Reply with the number only." > "work/brief-$number.txt"
  swarm brief "$worker" "work/brief-$number.txt"

  # The subagent reads the file and sends back one number.
  echo "$worker is reading $file ($(wc -w < "$file") words)"
  "$kit/agents/count-errors.sh" "$worker" "$file" "work/answer-$number.txt"
  total=$((total + $(cat "work/answer-$number.txt")))
done

truth="$(cat data/log-*.txt | grep -c 'ERROR')"
if [ "$total" -eq "$truth" ]; then
  swarm finish lead
else
  swarm finish lead --failed
fi

echo
swarm show
echo
echo "The team's answer:  $total errors"
echo "The true answer:    $truth errors"
