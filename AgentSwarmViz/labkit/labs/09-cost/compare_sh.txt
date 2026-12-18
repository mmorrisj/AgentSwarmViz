#!/usr/bin/env bash
# Lab 9: prints the cost of the four runs side by side.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
for run in small-solo small-team large-solo large-team; do
  if [ -f "work/$run.txt" ]; then
    cat "work/$run.txt"
  else
    echo "${run/-/ }: not run yet"
  fi
done
