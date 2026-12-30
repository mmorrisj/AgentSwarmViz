#!/usr/bin/env bash
# Lab 4: an orchestrator hands three slow jobs to three subagents, ONE AFTER ANOTHER.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
kit="$(cd ../.. && pwd)"

# If you press Ctrl and C, stop the workers too. Programs started with & carry on otherwise.
trap 'kill $(jobs -p) 2> /dev/null; exit 130' INT TERM HUP

# The run is named after this script: lab4-serial or lab4-parallel.
run="lab4-$(basename "$0" .sh)"
swarm new "$run" --replace
export SWARM_RUN="$run"

swarm spawn lead --orchestrator
for worker in worker-1 worker-2 worker-3; do
  swarm spawn "$worker" --parent lead
  echo "Do your part of the job and tell me when it is done." | swarm brief "$worker" -
done
swarm status lead waiting

# Each line waits for its worker to finish before the next line starts.
"$kit/agents/slow-worker.sh" worker-1
"$kit/agents/slow-worker.sh" worker-2
"$kit/agents/slow-worker.sh" worker-3

swarm finish lead
echo "The script has reached its end."
