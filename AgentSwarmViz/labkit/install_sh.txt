#!/usr/bin/env bash
# Installs the swarm lab kit for the person running it. No root is needed and
# nothing is downloaded. It is safe to run again.
set -euo pipefail

kit="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
bin="$HOME/.local/bin"
runs="${SWARM_RUNS:-$HOME/swarm-runs}"

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 was not found on this machine, and the lab kit needs it. Ask your instructor for help." >&2
  exit 1
fi
if ! python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)'; then
  echo "The lab kit needs Python 3.9 or newer, but this machine has $(python3 --version 2>&1). Ask your instructor for help." >&2
  exit 1
fi
if [ ! -f "$kit/site/index.html" ]; then
  echo "The viewer's files are missing from $kit/site. Unpack the lab kit again and run this script from inside it." >&2
  exit 1
fi

mkdir -p "$bin" "$runs"
chmod +x "$kit/bin/swarm"
ln -sfn "$kit/bin/swarm" "$bin/swarm"

if ! "$bin/swarm" --version >/dev/null; then
  echo "The swarm command was installed but did not start. Ask your instructor for help." >&2
  exit 1
fi

echo "Installed $("$bin/swarm" --version) from $kit"
echo "Your runs will be kept in $runs"
echo

case ":$PATH:" in
  *":$bin:"*)
    echo "Try it now:    swarm --help"
    ;;
  *)
    echo "One more step. Your terminal does not look in $bin for commands yet."
    echo "Run these two lines once, then try: swarm --help"
    echo
    # The single quotes are on purpose: $HOME and $PATH must reach .bashrc unexpanded.
    # shellcheck disable=SC2016
    echo '    echo '\''export PATH="$HOME/.local/bin:$PATH"'\'' >> ~/.bashrc'
    echo '    source ~/.bashrc'
    ;;
esac
