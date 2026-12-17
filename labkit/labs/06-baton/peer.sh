#!/usr/bin/env bash
# Plays one peer in a swarm of three. The peers take turns at a job of six steps.
#
#   peer.sh NAME NEXT
#
# NAME is this peer, and NEXT is the peer it hands the baton to.
# The rule: a peer may only work while it holds the baton.
# Holding the baton means that the file work/baton/NAME exists.
set -euo pipefail
name="$1" next="$2"

for turn in 1 2; do
  # Wait until I hold the baton.
  until [ -e "work/baton/$name" ]; do
    sleep 0.2
  done

  # Do the next step of the job. It is one more than the steps done so far.
  step=$(( $(wc -l < work/steps.txt) + 1 ))
  swarm status "$name" working
  sleep "${WORK_SECONDS:-2}"
  echo "step $step done by $name (its turn $turn)" >> work/steps.txt
  swarm status "$name" idle

  # Tell the next peer, then hand it the baton.
  # mv moves the file, so after this line I no longer hold the baton.
  echo "Step $step is done. It is your turn." | swarm message "$name" "$next" -
  mv "work/baton/$name" "work/baton/$next"
  swarm handoff "$next" --from "$name"
done
