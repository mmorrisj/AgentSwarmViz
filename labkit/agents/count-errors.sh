#!/usr/bin/env bash
# Plays a subagent that reads one log file and counts its errors.
#
#   count-errors.sh NAME LOG-FILE ANSWER-FILE
#
# NAME is the agent's name in the current run. The answer, one number, is
# written to ANSWER-FILE and sent back to the agent's parent.
set -euo pipefail
name="$1" log="$2" answer="$3"

swarm status "$name" working
swarm read "$name" "$log"            # reading the file fills the agent's context window
sleep "${PAUSE:-1}"                  # pretend the work takes a moment
grep -c "ERROR" "$log" > "$answer" || true   # grep -c prints 0 and "fails" when there are none
swarm result "$name" "$answer"       # only the short answer goes back, not the file
swarm finish "$name"
