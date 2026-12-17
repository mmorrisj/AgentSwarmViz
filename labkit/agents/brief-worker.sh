#!/usr/bin/env bash
# Plays a subagent that knows only what its brief tells it.
#
#   brief-worker.sh NAME BRIEF-FILE ANSWER-FILE
#
# It looks in the brief for three lines:
#   Goal:             what to count (words or lines)
#   Input:            which file to read
#   Expected output:  what the answer should look like
# Whatever the brief leaves out, the subagent has to guess, and it says so.
# It is only a script, so it understands a brief by looking for a few words:
# "word" or "line" in the goal, and "number" (or similar) in the expected output.
set -euo pipefail
name="$1" brief="$2" answer="$3"

# The text after a label such as "Goal:", or nothing if the brief has no such line.
# Capital letters and spaces around the label do not matter.
line_after() { sed -n "s/^[[:space:]]*$1[[:space:]]*:[[:space:]]*//Ip" "$brief" | head -n 1 | sed 's/[[:space:]]*$//'; }

goal="$(line_after "Goal")"
input="$(line_after "Input")"
input="${input%.}"                   # a full stop at the end of the line is not part of the file name
input="${input/#\~/$HOME}"           # ~ is short for your home folder
expected="$(line_after "Expected output")"

swarm status "$name" working

# Which file? Without a clear answer, it takes the first file it finds.
guess="$(find data -type f | sort | head -n 1)"
if [ -z "$input" ]; then
  echo "$name: The brief does not say which file to read, so I am guessing: $guess"
  input="$guess"
elif [ ! -f "$input" ]; then
  echo "$name: The brief says to read '$input', but there is no such file, so I am guessing: $guess"
  if [ -f "data/$input" ]; then
    echo "$name: (There is a file called '$input' inside the folder data. Its path is data/$input)"
  fi
  input="$guess"
fi

# What to count? Without a clear answer, it counts lines.
case "${goal,,}" in
  *word*) what="words"; count="$(wc -w < "$input")" ;;
  *line*) what="lines"; count="$(wc -l < "$input")" ;;
  *)
    echo "$name: I cannot tell from the brief whether to count words or lines, so I am guessing: lines"
    what="lines"; count="$(wc -l < "$input")"
    ;;
esac
echo "$name: I am counting the $what in $input"

swarm read "$name" "$input"
sleep "${PAUSE:-1}"

# How to answer? Without a clear answer, it writes a long, chatty reply.
case "${expected,,}" in
  *number* | *digit* | *figure* | *count* | *total* | *[0-9]*) echo "$count" > "$answer" ;;
  *)
    echo "$name: I cannot tell from the brief that the answer should be just a number, so I am writing a few sentences."
    echo "I had a look at the file called $input as you asked. It was quite interesting to read. I counted the $what in it and I believe there are $count of them. I hope this is the sort of thing you were looking for." > "$answer"
    ;;
esac

swarm result "$name" "$answer"
swarm finish "$name"
