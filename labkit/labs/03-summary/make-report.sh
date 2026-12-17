#!/usr/bin/env bash
# Lab 3, step one: the subagent does its work and writes a long report.
# Nothing is sent to the orchestrator yet.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
kit="$(cd ../.. && pwd)"

mkdir -p work
"$kit/agents/reporter.sh" work/report.txt
echo "The worker has written its report to work/report.txt"
