#!/usr/bin/env bash
# Plays the gate of a harness: may the agent make this tool call?
#
#   gate.sh RULES-FILE TOOL WHAT     for example: ./gate.sh my-rules.txt delete-folder logs
#   gate.sh RULES-FILE               only checks that the rules can be read
#
# It prints why, and stops with exit code 0 if the call is allowed, 1 if it is
# refused, and 2 if the rules file has a slip in it.
set -uo pipefail
rules="$1" asked_tool="${2:-}" asked_what="${3:-}"
tools=" list-files delete-folder compress-files run-command * "

slip() {
  echo "$rules, line $number: $1"
  exit 2
}

[ -f "$rules" ] || { echo "There is no file called $rules."; exit 2; }

# Read every line, so that a slip is found even below the rule that decides.
number=0 decision="" why=""
while read -r action tool what || [ -n "$action" ]; do
  number=$((number + 1))
  case "$action" in
    "" | "#"*) continue ;;                      # an empty line or a comment
    allow | refuse) ;;
    *) slip "a rule starts with allow or refuse, in small letters, not with $action." ;;
  esac
  [ -n "$what" ] || slip "a rule has three parts, for example: refuse delete-folder *"
  [[ "$tools" == *" $tool "* ]] || slip "there is no tool called $tool. The tools are:${tools% \* }"

  # The first rule that fits decides. With no quotes on the right, * means anything.
  # shellcheck disable=SC2053
  if [ -z "$decision" ] && [[ "$asked_tool" == $tool && "$asked_what" == $what ]]; then
    decision="$action" why="line $number: $action $tool $what"
  fi
done < "$rules"

[ -n "$asked_tool" ] || exit 0
if [ "$decision" = "allow" ]; then
  echo "allowed by $why"
  exit 0
elif [ "$decision" = "refuse" ]; then
  echo "refused by $why"
else
  echo "refused, because no rule allows it"
fi
exit 1
