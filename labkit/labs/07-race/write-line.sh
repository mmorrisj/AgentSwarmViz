#!/usr/bin/env bash
# Adds one line to the shared notes file, in two parts.
#
#   write-line.sh NAME NUMBER
#
# An agent does not write a whole line in one go. It writes the start, works
# out the rest, then writes the end. The short sleep stands in for that.
set -euo pipefail
name="$1" number="$2"

printf '%s finding %s: ' "$name" "$number" >> work/notes.txt
sleep 0.3
printf 'checked and fine\n' >> work/notes.txt
