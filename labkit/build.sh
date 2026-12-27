#!/usr/bin/env bash
# For developers, not learners. Builds the viewer and packs the lab kit into
# one tarball: labkit/dist/swarm-labkit.tar.gz. Needs Node.js for the viewer.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(dirname "$here")"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
kit="$stage/swarm-labkit"

if [ "${SKIP_VIEWER_BUILD:-0}" != "1" ]; then
  (cd "$repo/visualizer" && npm ci && npm run build)
fi

mkdir -p "$kit" "$here/dist"
cp -R "$here/bin" "$here/lib" "$here/agents" "$here/labs" "$here/sample" "$here/install.sh" "$here/README.md" "$kit/"
cp -R "$repo/visualizer/dist" "$kit/site"
# The notebooks ship as built; their plain-text sources stay in the repository.
mkdir -p "$kit/notebooks"
cp "$here"/notebooks/*.ipynb "$here/notebooks/swarmlab.py" "$here/notebooks/README.md" "$here/notebooks/requirements.txt" "$kit/notebooks/"
find "$kit" -name '__pycache__' -prune -exec rm -rf {} +
# Leave out anything a developer made while trying the labs.
made=(work predict.txt explain.txt orchestrator.json peer-broken.sh writer-locked.sh my-team.sh decision.txt present.txt my-rules.txt)
for name in "${made[@]}"; do
  find "$kit/labs" -name "$name" -prune -exec rm -rf {} +
done
rm -rf "$kit/labs/capstone/plan.json" "$kit/labs/capstone/briefs"
chmod +x "$kit/bin/swarm" "$kit/install.sh" "$kit/sample/sample-run.sh" "$kit"/agents/*.sh "$kit"/labs/*/*.sh "$kit"/labs/capstone/tools/*.sh

# Fixed owner and order, so the same sources always give the same tarball contents.
tar --sort=name --owner=0 --group=0 --numeric-owner -czf "$here/dist/swarm-labkit.tar.gz" -C "$stage" swarm-labkit
echo "Built $here/dist/swarm-labkit.tar.gz"
