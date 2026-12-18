#!/usr/bin/env bash
# Tells you whether lab 6 is finished and, if not, what to do next.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# shellcheck source-path=SCRIPTDIR
source ../check-lib.sh

check_note predict.txt "your prediction" "See step 1 in README.md."

# How many different steps a run got done, out of six.
steps_done() { cut -d' ' -f2 "work/steps-$1.txt" | sort -u | wc -l; }

if ! has_run lab6-rule || [ ! -f work/steps-rule.txt ]; then
  todo "The peers have not run with the rule yet. Run: ./run.sh rule"
elif [ "$(steps_done rule)" -ne 6 ]; then
  todo "With the rule, all six steps should get done, but only $(steps_done rule) did. peer.sh may have been changed. Put it back by unpacking the lab kit again (see ~/swarm-labkit/README.md), then run: ./run.sh rule"
else
  ok "With the rule, one peer worked at a time and all six steps got done."
fi

if [ ! -f peer-broken.sh ]; then
  todo "There is no peer-broken.sh yet. Make it with: cp peer.sh peer-broken.sh   Then change mv to cp in it (step 6 in README.md)."
elif grep -q '^ *mv "work/baton' peer-broken.sh; then
  todo "peer-broken.sh still moves the baton with mv, so it still follows the rule. Open it, change the word mv near the end to cp, then run: ./run.sh broken"
elif has_run lab6-broken && [ "$(agent_fact lab6-broken peer-1 status)" = "error" ]; then
  todo "The last broken run stopped with an error, so there is a slip in peer-broken.sh. Start again from a fresh copy: cp peer.sh peer-broken.sh   Then change only the word mv to cp (step 6 in README.md) and run: ./run.sh broken"
elif ! has_run lab6-broken || [ ! -f work/steps-broken.txt ]; then
  todo "The peers have not run with the rule broken yet. Run: ./run.sh broken"
elif [ "$(steps_done broken)" -eq 6 ]; then
  todo "The last broken run still got all six steps done, so the baton was not copied. Check that peer-broken.sh says cp where peer.sh says mv, then run: ./run.sh broken   If you cannot see what is wrong, start again with: cp peer.sh peer-broken.sh"
else
  ok "With the rule broken, two peers worked at once and only $(steps_done broken) of the six steps got done."
fi

check_note explain.txt "your explanation" "See the last step in README.md."
finish_check
