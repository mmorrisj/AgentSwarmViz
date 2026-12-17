#!/usr/bin/env bash
# Checks a report on its input against the orders file, counting a different way.
# Stops with exit code 0 if the report's number is right, and 1 if it is not.
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1
report="$(cat)"
total=0
while read -r _ _ items status; do
  if [ "$status" = late ]; then
    total=$((total + items))
  fi
done < data/orders.txt
if grep -q -w "$total" <<< "$report"; then
  echo "The report is right: $total items."
  exit 0
fi
echo "The report is wrong. It should say $total items."
exit 1
