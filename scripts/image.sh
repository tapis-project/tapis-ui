#!/usr/bin/env bash
# Build tapis/tapisui:TAG by hand with the same /build.json provenance CI bakes in,
# so a hand-pushed image (alphaNN and the like) still says which commit it is.
# usage: scripts/image.sh TAG [--push]
set -euo pipefail
tag=${1:?usage: scripts/image.sh TAG [--push]}
cd "$(dirname "$0")/.."

# The image must be exactly a commit: in a jj checkout git HEAD is @-, so an
# @ with changes would build a tree no commit has.
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "uncommitted changes: commit them (or jj new) first, so the image matches a commit" >&2
  exit 1
fi
commit=$(git rev-parse HEAD)

docker build -f Dockerfile.nix \
  --build-arg TAPISUI_COMMIT="$commit" \
  --build-arg TAPISUI_IMAGE_TAG="$tag" \
  --build-arg TAPISUI_BUILD="$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  -t "tapis/tapisui:$tag" .
echo "built tapis/tapisui:$tag from $commit"

if [ "${2:-}" = "--push" ]; then
  docker push "tapis/tapisui:$tag"
fi
