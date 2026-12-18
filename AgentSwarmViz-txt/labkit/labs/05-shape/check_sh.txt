#!/usr/bin/env bash
# Tells you whether lab 5 is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

check_note predict.txt "your prediction" "See step 1 in README.md."

# How many agents of a run have finished well.
done_in() { swarm show "$1" --plain | awk -F'\t' '$1 == "agent" && $6 == "done"' | wc -l; }

if ! has_run lab5-pipeline; then
  todo "The pipeline has not been run yet. Run: swarm run pipeline.json"
elif [ "$(done_in lab5-pipeline)" -ne 3 ] || [ -n "$(agent_fact lab5-pipeline lead status)" ]; then
  todo "The run lab5-pipeline is no longer the pipeline of three agents. That happens if orchestrator.json is run while its run name is still lab5-pipeline. Make the pipeline run again with: swarm run pipeline.json   If that does not help, pipeline.json itself was changed: put it back by unpacking the lab kit again (see ~/swarm-labkit/README.md)."
else
  ok "You ran the job as a pipeline. The reporter held $(agent_fact lab5-pipeline reporter held) tokens."
fi

if [ ! -f orchestrator.json ]; then
  todo "There is no orchestrator.json yet. Make it with: cp pipeline.json orchestrator.json   Then make the three changes in step 7 of README.md."
elif ! swarm check orchestrator.json > /dev/null 2>&1; then
  todo "orchestrator.json has a problem. Run: swarm check orchestrator.json   It names the line and says how to fix it."
elif ! grep -q '"lab5-orchestrator"' orchestrator.json; then
  todo "In orchestrator.json the run is not called lab5-orchestrator yet. Change the \"run\" line to: \"run\": \"lab5-orchestrator\","
elif ! grep -q '"shape": *"orchestrator"' orchestrator.json; then
  todo "In orchestrator.json the shape is still a pipeline. Change the \"shape\" line to: \"shape\": \"orchestrator\",   and add the lead (step 7 in README.md)."
elif ! has_run lab5-orchestrator; then
  todo "Your orchestrator plan has not been run yet. Run: swarm run orchestrator.json"
elif [ "$(agent_fact lab5-orchestrator lead status)" != "done" ] || [ "$(done_in lab5-orchestrator)" -ne 4 ]; then
  todo "The run lab5-orchestrator did not finish with a lead and three workers. Run it again and read what it prints: swarm run orchestrator.json"
else
  ok "You ran the same job with an orchestrator. The lead held $(agent_fact lab5-orchestrator lead held) tokens."
fi

check_note explain.txt "your explanation" "See the last step in README.md."
finish_check
