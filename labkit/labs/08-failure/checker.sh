#!/usr/bin/env bash
# Plays a separate agent that checks the worker's answer.
#
#   checker.sh NAME
#
# It adds the amounts up itself, a different way, and compares. It stops with
# exit code 0 if the answer is right and exit code 1 if it is not.
set -uo pipefail
name="${1:-checker}"

# The checker joins the team the first time it is needed.
swarm spawn "$name" --parent lead 2> /dev/null || true
swarm brief "$name" work/answer.txt
swarm status "$name" working
swarm read "$name" data/amounts.txt
sleep "${PAUSE:-1}"

answer="$(cat work/answer.txt)"
total=0
while read -r amount; do
  total=$((total + amount))
done < data/amounts.txt

if [ "$answer" -eq "$total" ]; then
  echo "The answer $answer is right." | tee work/check.txt
  swarm result "$name" work/check.txt
  swarm finish "$name"
  exit 0
fi
echo "The answer $answer is wrong." | tee work/check.txt
swarm result "$name" work/check.txt
swarm status "$name" idle
exit 1
