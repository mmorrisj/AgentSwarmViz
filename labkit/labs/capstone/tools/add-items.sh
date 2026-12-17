#!/usr/bin/env bash
# Adds up the number of items in the orders on its input. The number is the third word of each line.
awk '{ sum += $3 } END { print sum + 0 }'
