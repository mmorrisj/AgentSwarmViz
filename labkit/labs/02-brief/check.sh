#!/usr/bin/env bash
# Tells you whether lab 2 is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

check_note predict.txt "your prediction" "See step 2 in README.md."

if has_run lab2-vague; then
  ok "You ran the starter brief and saw what came back."
else
  todo "The starter brief has not been sent yet. Run: ./run.sh brief-vague.txt"
fi

for label in "Goal" "Input" "Expected output"; do
  if [ -n "$(sed -n "s/^[[:space:]]*${label}[[:space:]]*:[[:space:]]*//Ip" brief.txt | head -n 1)" ]; then
    ok "Your brief has a line for \"$label:\"."
  else
    todo "In brief.txt, write something after \"$label:\" on the same line."
  fi
done

input="$(sed -n 's/^[[:space:]]*Input[[:space:]]*:[[:space:]]*//Ip' brief.txt | head -n 1 | sed 's/[[:space:]]*$//')"
input="${input%.}"
input="${input/#\~/$HOME}"
if [ -n "$input" ] && [ ! -f "$input" ]; then
  todo "Your brief says to read '$input', but there is no such file. List the files with: ls data"
fi

if ! has_run lab2-mine; then
  todo "Your own brief has not been sent yet. Run: ./run.sh brief.txt"
elif [ "$(agent_fact lab2-mine lead status)" = "done" ]; then
  ok "Your brief got the lead exactly what it needed."
else
  todo "Your brief did not get the right answer yet. The lead needs the number of words in data/meeting-notes.txt, as a number. Read what the worker said it counted and what it had to guess, fix brief.txt, and run: ./run.sh brief.txt"
fi

check_note explain.txt "your explanation" "See the last step in README.md."
finish_check
