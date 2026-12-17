#!/usr/bin/env bash
# Lab 1, first run: ONE agent reads all five log files by itself.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

budget=1000              # how many words this agent can hold at once
pause="${PAUSE:-1}"      # seconds to wait between steps, so you can follow along

swarm new lab1-solo --replace
export SWARM_RUN=lab1-solo

swarm spawn solo --budget "$budget"
swarm status solo working

for file in data/log-*.txt; do
  echo "solo is reading $file ($(wc -w < "$file") words)"
  swarm read solo "$file"
  sleep "$pause"
done

# An agent that has read more than it can hold loses the oldest words.
# So solo can only count errors in the last $budget words it read.
remembered="$(cat data/log-*.txt | tr -s '[:space:]' '\n' | tail -n "$budget")"
answer="$(grep -c '^ERROR$' <<< "$remembered" || true)"
truth="$(cat data/log-*.txt | grep -c 'ERROR')"

if [ "$answer" -eq "$truth" ]; then
  swarm finish solo
else
  swarm finish solo --failed
fi

echo
swarm show
echo
read_words="$(cat data/log-*.txt | wc -w)"
if [ "$read_words" -gt "$budget" ]; then
  echo "solo read $read_words words but can only hold $budget, so it forgot the first $((read_words - budget)) words it read."
fi
echo "solo's answer:    $answer errors"
echo "The true answer:  $truth errors"
