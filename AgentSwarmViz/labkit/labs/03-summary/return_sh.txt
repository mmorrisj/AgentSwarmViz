#!/usr/bin/env bash
# Lab 3: the subagent sends its work back to the orchestrator.
#
#   ./return.sh full        send back the whole report
#   ./return.sh summary     send back only your summary
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

choice="${1:-}"
case "$choice" in
  full)    file="work/report.txt" ;;
  summary) file="work/summary.txt" ;;
  *)
    echo "Say what to send back. Use one of these:"
    echo "  ./return.sh full"
    echo "  ./return.sh summary"
    exit 1
    ;;
esac

if [ ! -f work/report.txt ]; then
  echo "There is no report yet. Make it first: ./make-report.sh"
  exit 1
fi
if [ ! -f "$file" ]; then
  echo "There is no file called $file yet. Make it first (see step 8 in README.md)."
  exit 1
fi

swarm new "lab3-$choice" --replace
export SWARM_RUN="lab3-$choice"

swarm spawn lead --orchestrator --budget 1000
swarm status lead working
sleep "${PAUSE:-1}"

# The worker gets a big context window, because its job is a big one.
swarm spawn worker --parent lead --budget 10000
echo "Check every file in the archive and tell me what you find." | swarm brief worker -
swarm status lead waiting
swarm status worker working
swarm read worker work/report.txt    # the worker's own work fills the worker's own context window
sleep "${PAUSE:-2}"

# What the worker sends back is the file you chose. --raw says how big its whole work was.
swarm result worker "$file" --raw "$(wc -w < work/report.txt)"
swarm finish worker
sleep "${PAUSE:-1}"

# The lead can only use what fits in its own context window.
sent="$(wc -w < "$file")"
if [ "$sent" -gt 1000 ]; then
  swarm finish lead --failed
else
  swarm finish lead
fi

echo "The worker sent back $file. Lines: $(wc -l < "$file"). Words: $sent."
echo
swarm show
echo
if [ "$sent" -gt 1000 ]; then
  echo "The lead has room for 1000 words and was sent $sent, so it lost most of the report and could not finish its job."
else
  echo "The lead has room for 1000 words and was sent $sent, so it finished its job with room to spare."
fi
