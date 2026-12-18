#!/usr/bin/env bash
# Tells you whether lab 9 is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

check_note predict.txt "your prediction" "See step 1 in README.md."

missing=""
for run in "small solo" "small team" "large solo" "large team"; do
  if ! has_run "lab9-${run/ /-}"; then
    missing="${missing:+$missing, then }./run.sh $run"
  fi
done
if [ -n "$missing" ]; then
  todo "Not all four runs have been made yet. Run: $missing"
else
  ok "You ran both jobs both ways."
fi

# What decision.txt says for one job: solo, team, or nothing yet.
choice() { grep -i "^ *$1 *:" decision.txt 2> /dev/null | tail -n 1 | grep -i -o -w -e solo -e team | head -n 1 | tr '[:upper:]' '[:lower:]'; }

if [ ! -f decision.txt ] || [ -z "$(choice small)" ] || [ -z "$(choice large)" ]; then
  todo "Write your two decisions in decision.txt (step 7 in README.md). It needs one line that starts with  small:  and one that starts with  large:  and each must say solo or team."
elif [ "$(choice small)" != solo ]; then
  todo "Look again at the small job with ./compare.sh. Both ways got the right answer, so which used fewer tokens? Write decision.txt again (step 7 in README.md)."
elif [ "$(choice large)" != team ]; then
  todo "Look again at the large job with ./compare.sh. One way got the wrong answer. Write decision.txt again (step 7 in README.md)."
else
  ok "You chose one agent for the small job and a team for the large one."
fi

check_note explain.txt "your explanation" "See the last step in README.md."
finish_check
