#!/usr/bin/env bash
# Plays a subagent that writes five findings to the team's shared notes file.
#
#   writer.sh NAME
#
# NAME is the agent's name in the current run.
set -euo pipefail
name="$1"

swarm status "$name" working
for number in 1 2 3 4 5; do
  ./write-line.sh "$name" "$number"
  swarm note "$name" findings        # tell the viewer: this agent wrote to shared memory
done
swarm finish "$name"
