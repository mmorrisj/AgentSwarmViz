#!/usr/bin/env bash
# Plays a subagent whose job takes a few seconds.
#
#   slow-worker.sh NAME
#
# NAME is the agent's name in the current run.
set -euo pipefail
name="$1"

swarm status "$name" working
sleep "${WORK_SECONDS:-4}"           # the slow part
echo "$name finished its part" | swarm result "$name" -
swarm finish "$name"
