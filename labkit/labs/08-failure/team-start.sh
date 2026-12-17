#!/usr/bin/env bash
# Lab 8: an orchestrator gives one worker a job: add up the amounts in data/amounts.txt.
#
#   ./my-team.sh NAME      NAME is what to call the run, for example: ./my-team.sh once
#
# There is no "set -e" here on purpose. This script has to carry on after the
# worker fails, so that it can look at how it failed.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1

if [ -z "${1:-}" ]; then
  echo "Give the run a name, for example:  ./my-team.sh once"
  exit 1
fi
swarm new "lab8-$1" --replace || exit 1
export SWARM_RUN="lab8-$1"

mkdir -p work
rm -f work/answer.txt

swarm spawn lead --orchestrator
swarm spawn worker --parent lead
echo "Add up the amounts in data/amounts.txt and send me the total." > work/brief.txt
swarm brief worker work/brief.txt
swarm status lead waiting

# Runs the worker once. The number is which try this is: 1 for the first.
try_worker() {
  if [ "$1" -gt 1 ]; then
    swarm retry worker "$(($1 - 1))" work/brief.txt     # the lead asks again
  fi
  ./worker.sh worker "$1"
  code=$?                    # $? is the exit code of the command that just ran
  if [ "$code" -ne 0 ]; then
    echo "Try $1: worker.sh stopped with exit code $code."
    swarm fail worker
    rm -f work/answer.txt
  else
    echo "Try $1: worker.sh finished with exit code 0 and sent back $(cat work/answer.txt)."
  fi
  return "$code"
}

# YOUR JOB. At first the worker gets one try, on the line below.
# README.md tells you how to change it, in step 9 and again in step 13.
try_worker 1

swarm status lead working
if [ -f work/answer.txt ]; then
  swarm finish worker
  swarm finish lead
  echo
  echo "The team's answer: $(cat work/answer.txt)"
else
  swarm finish lead --failed
  echo
  echo "The team has no answer."
fi
