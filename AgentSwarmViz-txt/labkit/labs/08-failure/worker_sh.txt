#!/usr/bin/env bash
# Plays a subagent that adds up the amounts in data/amounts.txt.
#
#   worker.sh NAME TRY
#
# NAME is the agent's name in the current run, and TRY is which try this is.
# So that the lab goes the same way for everyone, this worker goes wrong in a
# set pattern:
#   tries 1 and 2   the tool it needs is busy, and it stops with exit code 1
#   try 3           it reports success, but it has missed the last five amounts
#   try 4 and on    it gets the right answer
set -uo pipefail
name="$1" try="$2"

swarm status "$name" working
swarm read "$name" data/amounts.txt
sleep "${PAUSE:-1}"

if [ "$try" -le 2 ]; then
  echo "worker: the adding tool is busy, so I cannot do the job" >&2
  exit 1
fi

if [ "$try" -eq 3 ]; then
  head -n 10 data/amounts.txt | awk '{ sum += $1 } END { print sum }' > work/answer.txt
else
  awk '{ sum += $1 } END { print sum }' data/amounts.txt > work/answer.txt
fi
swarm result "$name" work/answer.txt
exit 0
