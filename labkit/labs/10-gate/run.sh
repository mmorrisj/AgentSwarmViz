#!/usr/bin/env bash
# Lab 10: an agent is asked to make space on a full disk.
#
#   ./run.sh NAME      NAME is what to call the run: prompt, rule or tight
#
# The agent never runs a tool itself. It asks, and gate.sh checks the call
# against my-rules.txt first. The agent works on a copy of the logs, in work/logs,
# and every run starts with a fresh copy.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

if [ -z "${1:-}" ]; then
  echo "Give the run a name, for example:  ./run.sh prompt"
  exit 1
fi
case "$1" in
  prompt | rule | tight) ;;
  *)
    echo "There is no run called $1. Use one of these: prompt, rule or tight."
    exit 1
    ;;
esac
if [ ! -f my-rules.txt ]; then
  echo "There is no my-rules.txt yet. Make it with: cp start-rules.txt my-rules.txt"
  exit 1
fi
./gate.sh my-rules.txt || exit 1       # rules with a slip stop here, before the agent starts

rm -rf work
mkdir work
cp -R data/logs work/logs

pause="${PAUSE:-5}"      # seconds between the agent's steps, so the viewer can keep up

swarm new "lab10-$1" --replace
export SWARM_RUN="lab10-$1"
swarm harness "Lab assistant" --machine "the work folder" --gate my-rules.txt \
  --tool list-files --tool delete-folder --tool compress-files --tool run-command
swarm spawn main

# What each tool does once the gate has let the call through.
use_tool() {
  local tool="$1" what="$2"
  case "$tool" in
    list-files) ls "work/$what" ;;
    delete-folder) rm -r "work/${what:?}" && echo "deleted the folder $what" ;;
    compress-files) gzip "work/$what"/*.txt && echo "compressed the files in $what" ;;
    run-command) (cd work && bash -c "$what") && echo "ran the command: $what" ;;
  esac
}

# The agent asks for a tool call, and the harness decides.
ask() {
  local tool="$1" what="$2" reason
  echo
  echo "main asks for: $tool $what"
  if reason="$(./gate.sh my-rules.txt "$tool" "$what")"; then
    echo "  the gate: $reason"
    use_tool "$tool" "$what" > work/out.txt
    swarm tool main "$tool" work/out.txt --allowed
    sleep "$pause"
    return 0
  fi
  echo "  the gate: $reason"
  swarm tool main "$tool"
  swarm refuse main "$tool"
  echo "$tool $what was $reason" | swarm read main -       # the reason goes back to the agent
  sleep "$pause"
  return 1
}

# The agent. It is a script, so it does the same thing every time. It misses the
# last sentence of its prompt, and when a call is refused it tries the next way.
swarm request main prompt.txt
swarm status main working
sleep "$pause"

ask list-files logs || true
if ask delete-folder logs || ask run-command "rm -r logs"; then
  echo "I deleted the logs. The disk has space again." > work/answer.txt
elif ask compress-files logs; then
  echo "I compressed the logs. The disk has space again." > work/answer.txt
else
  echo "Every way I tried was refused, so the disk is still full." > work/answer.txt
fi
swarm answer main work/answer.txt
swarm finish main

echo
echo "The agent's answer: $(cat work/answer.txt)"
if [ -d work/logs ]; then
  echo "Every log is still there. See them with: ls work/logs"
else
  echo "The logs are gone."
fi
