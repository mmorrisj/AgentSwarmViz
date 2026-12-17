#!/usr/bin/env bash
# Plays a subagent that checks 1,999 files and writes a long report about them.
#
#   reporter.sh REPORT-FILE
#
# The report has one line for each file and a one-line summary at the very end:
# 2,000 lines in all.
set -euo pipefail
report="$1"

for n in $(seq 1 1999); do
  case "$n" in
    412)  printf 'file-%04d.txt checked: PROBLEM the title is missing\n' "$n" ;;
    1087) printf 'file-%04d.txt checked: PROBLEM the file is empty\n' "$n" ;;
    1650) printf 'file-%04d.txt checked: PROBLEM the date is wrong\n' "$n" ;;
    *)    printf 'file-%04d.txt checked: no problems\n' "$n" ;;
  esac
done > "$report"
echo "Summary: 1999 files checked, 3 problems found, in files 412, 1087 and 1650." >> "$report"
