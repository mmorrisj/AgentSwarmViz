#!/usr/bin/env bash
# Lab 7: two subagents write to one shared notes file at the same time.
#
#   ./run.sh race      the workers run writer.sh, which takes no care
#   ./run.sh locked    the workers run your writer-locked.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

# If you press Ctrl and C, stop the workers too. Programs started with & carry on otherwise.
trap 'kill $(jobs -p) 2> /dev/null; exit 130' INT TERM HUP

case "${1:-}" in
  race)   script=./writer.sh ;;
  locked) script=./writer-locked.sh ;;
  *)      echo "Say which workers to run:  ./run.sh race   or   ./run.sh locked"; exit 1 ;;
esac
if [ ! -f "$script" ]; then
  echo "There is no writer-locked.sh yet. Make it first: cp writer.sh writer-locked.sh"
  exit 1
fi

swarm new "lab7-$1" --replace
export SWARM_RUN="lab7-$1"

mkdir -p work
: > work/notes.txt        # start with an empty notes file

swarm spawn lead --orchestrator
for worker in worker-1 worker-2; do
  swarm spawn "$worker" --parent lead
  echo "Write your five findings in the shared notes file." | swarm brief "$worker" -
done
swarm status lead waiting

# Both workers write at the same time. The second starts a moment after the first.
bash "$script" worker-1 &
sleep 0.15
bash "$script" worker-2 &
wait

# A whole line looks like this:  worker-1 finding 3: checked and fine
whole="$(grep -c -x 'worker-[12] finding [1-5]: checked and fine' work/notes.txt || true)"
if [ "$whole" -lt 10 ]; then
  swarm conflict worker-1 worker-2 findings
fi

# The lead reads the notes to finish the job.
swarm status lead working
swarm recall lead findings work/notes.txt
if [ "$whole" -eq 10 ]; then
  swarm finish lead
else
  swarm finish lead --failed
fi
cp work/notes.txt "work/notes-$1.txt"

echo
echo "The shared notes file:"
echo
cat work/notes.txt
echo
echo "Whole lines: $whole of 10"
if [ ! -s work/notes.txt ]; then
  echo "The workers wrote nothing at all, so they stopped with an error. Read the error above."
  echo "It is most likely a slip in $script."
elif [ "$whole" -lt 10 ]; then
  echo "The two workers wrote at the same moment and their lines got mixed up."
fi
