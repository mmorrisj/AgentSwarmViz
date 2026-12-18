#!/usr/bin/env bash
# Lab 2: an orchestrator sends one subagent a brief, and checks what comes back.
#
#   ./run.sh brief-vague.txt      the starter brief
#   ./run.sh brief.txt            your own brief
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
kit="$(cd ../.. && pwd)"

brief="${1:-}"
if [ -z "$brief" ]; then
  echo "Say which brief to send. For example: ./run.sh brief-vague.txt"
  exit 1
fi
if [ ! -f "$brief" ]; then
  echo "There is no file called '$brief' in this folder. Check the spelling. The briefs here are:"
  ls brief*.txt
  exit 1
fi

# The starter brief and your own brief are kept as two separate runs.
if [ "$brief" = "brief-vague.txt" ]; then run="lab2-vague"; else run="lab2-mine"; fi
mkdir -p work

swarm new "$run" --replace
export SWARM_RUN="$run"

swarm spawn lead --orchestrator --budget 300
swarm status lead working
sleep "${PAUSE:-1}"

swarm spawn worker --parent lead --budget 300
swarm brief worker "$brief"
swarm status lead waiting

"$kit/agents/brief-worker.sh" worker "$brief" work/answer.txt

# What the lead needed all along: the number of words in the meeting notes.
needed="$(wc -w < data/meeting-notes.txt)"
answer="$(cat work/answer.txt)"

echo
echo "The worker's answer:  $answer"
echo "What the lead needed: $needed (the number of words in data/meeting-notes.txt, and nothing else)"
echo
if [ "$answer" = "$needed" ]; then
  swarm finish lead
  echo "The answer is exactly what the lead needed."
else
  swarm finish lead --failed
  echo "That is not what the lead needed. The worker only knows what the brief told it."
  echo "Read the worker's lines above: they say what it counted, in which file, and what it had to guess."
fi
