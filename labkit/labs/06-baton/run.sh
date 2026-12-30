#!/usr/bin/env bash
# Lab 6: three peers take turns at a job of six steps, passing a baton.
#
#   ./run.sh rule      the peers run peer.sh, which follows the rule
#   ./run.sh broken    the peers run your peer-broken.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

# If you press Ctrl and C, stop the peers too. Programs started with & carry on otherwise.
trap 'kill $(jobs -p) 2> /dev/null; exit 130' INT TERM HUP

case "${1:-}" in
  rule)   script=./peer.sh ;;
  broken) script=./peer-broken.sh ;;
  *)      echo "Say which peers to run:  ./run.sh rule   or   ./run.sh broken"; exit 1 ;;
esac
if [ ! -f "$script" ]; then
  echo "There is no peer-broken.sh yet. Make it first: cp peer.sh peer-broken.sh"
  exit 1
fi

swarm new "lab6-$1" --replace
export SWARM_RUN="lab6-$1"

rm -rf work/baton
mkdir -p work/baton
: > work/steps.txt        # start with an empty list of steps

for peer in peer-1 peer-2 peer-3; do
  swarm spawn "$peer"
done

# Each peer hands the baton to the next, and the last hands it back to the first.
pids=()
bash "$script" peer-1 peer-2 & pids+=("$!")
bash "$script" peer-2 peer-3 & pids+=("$!")
bash "$script" peer-3 peer-1 & pids+=("$!")

# Give the baton to peer-1. From here on the peers pass it among themselves.
touch work/baton/peer-1
swarm handoff peer-1

# While the peers work, keep looking at how many batons there are.
# If a peer stops with an error, the others would wait for the baton for ever, so stop them all.
most=1
while [ "${#pids[@]}" -gt 0 ]; do
  now="$(find work/baton -type f | wc -l)"
  if [ "$now" -gt "$most" ]; then most="$now"; fi
  still=()
  for pid in "${pids[@]}"; do
    if kill -0 "$pid" 2> /dev/null; then
      still+=("$pid")
    elif ! wait "$pid"; then
      kill "${pids[@]}" 2> /dev/null || true
      wait 2> /dev/null || true
      for peer in peer-1 peer-2 peer-3; do swarm finish "$peer" --failed; done
      echo
      echo "A peer stopped with an error, so the run was stopped. Read the error above."
      echo "It is most likely a slip in $script. To start again from a fresh copy, run: cp peer.sh peer-broken.sh"
      exit 1
    fi
  done
  pids=("${still[@]+"${still[@]}"}")
  sleep 0.1
done

for peer in peer-1 peer-2 peer-3; do
  swarm finish "$peer"
done
cp work/steps.txt "work/steps-$1.txt"

echo
echo "The steps, in the order they were done:"
echo
cat work/steps.txt
echo
echo "Most batons at one moment: $most"
twice="$(cut -d' ' -f2 work/steps.txt | sort -n | uniq -d | tr '\n' ' ')"
never="$(for step in 1 2 3 4 5 6; do grep -q "^step $step " work/steps.txt || printf '%s ' "$step"; done)"
echo "Steps done twice:          ${twice:-none}"
echo "Steps never done:          ${never:-none}"
