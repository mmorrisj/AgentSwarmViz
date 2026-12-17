#!/usr/bin/env bash
# For developers. Installs the built tarball on a clean Rocky Linux 9 with no
# network and no root, the way a learner would, and checks that it works.
# Needs Docker and labkit/dist/swarm-labkit.tar.gz (run build.sh first).
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
tarball="$here/../dist/swarm-labkit.tar.gz"
[ -f "$tarball" ] || { echo "Build the tarball first: labkit/build.sh" >&2; exit 1; }

# The quoted script runs inside the container, so nothing in it may expand here.
# shellcheck disable=SC2016
docker run --rm --network none --user 1000:1000 -e HOME=/home/learner --tmpfs /home/learner:exec,uid=1000,gid=1000 \
  -v "$tarball":/media/swarm-labkit.tar.gz:ro -v "$here/..":/src:ro rockylinux:9 bash -c '
set -euo pipefail
cat /etc/rocky-release
echo "user id: $(id -u), python: $(python3 --version)"
export PATH="$HOME/.local/bin:$PATH"   # what the stock Rocky 9 ~/.bashrc does

cd "$HOME"
tar -xzf /media/swarm-labkit.tar.gz -C ~
~/swarm-labkit/install.sh
swarm --version
swarm check ~/swarm-labkit/sample/plan.json

swarm serve > serve.log 2>&1 &
server=$!
trap "kill $server" EXIT
sleep 1

PAUSE=0 ~/swarm-labkit/sample/sample-run.sh
swarm runs

python3 - <<PY
import json, urllib.request
base = "http://127.0.0.1:8000"
page = urllib.request.urlopen(base + "/").read().decode()
assert "<div id=\"root\">" in page, "the viewer page was not served"
listed = json.load(urllib.request.urlopen(base + "/api/runs"))
assert [r["name"] for r in listed] == ["sample"] and listed[0]["events"] == 17, listed
stream = urllib.request.urlopen(base + "/api/runs/current/events")
kinds = []
while len(kinds) < 17:
    line = stream.readline().decode()
    if line.startswith("data: "):
        kinds.append(json.loads(line[6:])["type"])
assert kinds[0] == "agent_spawned" and kinds[-1] == "agent_finished", kinds
print("viewer page, run list and live stream all answered:", len(kinds), "events")
PY

# The unit tests too, on this Python.
cd /src && python3 -B -m unittest discover -s . -t . -p "test_*.py" 2>&1 | tail -3
echo "ROCKY 9 CHECK PASSED"
'
