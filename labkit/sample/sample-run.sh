#!/usr/bin/env bash
# A small team, played by this script, so you can check that the viewer works.
# One orchestrator hands two jobs to two subagents and collects their results.
#
# Run it with:   ./sample-run.sh
# Then open the viewer (swarm serve) and choose the run called "sample".
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

# How long each pretend piece of work takes, in seconds. Set PAUSE=0 to go fast.
pause="${PAUSE:-2}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

swarm new sample --replace
export SWARM_RUN=sample

swarm spawn lead --orchestrator --budget 300
swarm status lead working
sleep "$pause"

swarm spawn worker-1 --parent lead --budget 200
swarm spawn worker-2 --parent lead --budget 200
swarm brief worker-1 briefs/worker-1.txt
swarm brief worker-2 briefs/worker-2.txt
swarm status lead waiting

# Each subagent reads the notes, does its job and sends back a short answer.
subagent() {
  local name="$1"
  shift
  swarm status "$name" working
  swarm read "$name" notes.txt
  sleep "$pause"
  "$@" > "$work/$name.txt"
  swarm result "$name" "$work/$name.txt"
  swarm finish "$name"
}

count_errors() { grep -c "error" notes.txt; }
longest_line() { awk '{ if (length($0) > max) { max = length($0); line = NR } } END { print line, max }' notes.txt; }

# The & runs both subagents at the same time, and wait pauses until both are done.
subagent worker-1 count_errors &
subagent worker-2 longest_line &
wait

swarm status lead working
sleep "$pause"
swarm finish lead

echo "The sample run is finished. Lines mentioning an error: $(cat "$work/worker-1.txt")"
