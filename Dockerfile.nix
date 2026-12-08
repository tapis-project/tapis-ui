# syntax=docker/dockerfile:1.7-labs
FROM nixos/nix:2.26.4 as build-stage

WORKDIR /tapisui

# ── Layer 1: Nix closure (cached unless flake.nix/flake.lock change) ──
COPY flake.nix flake.lock ./
RUN nix --extra-experimental-features 'nix-command flakes' develop --command true

# ── Layer 2: Node dependencies (cached unless lockfile/workspace change) ──
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Copy only package.json from each workspace package for pnpm install
COPY packages/tapisui-api/package.json packages/tapisui-api/
COPY packages/tapisui-common/package.json packages/tapisui-common/
COPY packages/tapisui-hooks/package.json packages/tapisui-hooks/
COPY packages/tapisui-extensions-core/package.json packages/tapisui-extensions-core/
COPY packages/tapisui-extension-devtools/package.json packages/tapisui-extension-devtools/
COPY packages/demo-tapisui-extension/package.json packages/demo-tapisui-extension/
COPY packages/example-extension/package.json packages/example-extension/
COPY packages/icicle-tapisui-extension/package.json packages/icicle-tapisui-extension/
COPY packages/scoped-tapisui-extension/package.json packages/scoped-tapisui-extension/
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    nix --extra-experimental-features 'nix-command flakes' develop --command pnpm install --frozen-lockfile

# ── Layer 3: Source + build (only this reruns on code changes) ──
COPY \
  --exclude=**node_modules* \
  --exclude=**dist* \
  --exclude=./.vscode \
  --exclude=./__pycache__ \
  --exclude=./__mocks__ \
  --exclude=./.jj \
  --exclude=./.github \
  --exclude=./build \
  --exclude=./deploy \
  ./ ./
RUN --mount=type=cache,target=/tapisui/node_modules/.cache \
    nix --extra-experimental-features 'nix-command flakes' develop --command bash -c 'pnpm -r build && pnpm build'

FROM nginx:alpine as production-stage
COPY --from=build-stage /tapisui/dist /usr/share/nginx/html

# Build provenance at /build.json, in the shape the Tapis services' healthchecks
# use: version = <release>-<8-char commit>, release = the top '## ' heading of
# CHANGELOG.md (as pods does), image_tag = the image's own tag (alpha48, dev...).
# CI passes the commit; scripts/image.sh does the same for images built by hand.
# A build that passes no commit reports the release alone, never a guess.
# Kept in this stage so they never invalidate the build-stage cache.
ARG TAPISUI_COMMIT=
ARG TAPISUI_IMAGE_TAG=local
ARG TAPISUI_BUILD=
COPY CHANGELOG.md /tmp/CHANGELOG.md
RUN release=$(sed -n 's/^## \([^ ]*\).*/\1/p' /tmp/CHANGELOG.md | head -1) \
 && rm /tmp/CHANGELOG.md \
 && commit=$(printf '%.8s' "$TAPISUI_COMMIT") \
 && if [ -n "$commit" ]; then version="$release-$commit"; commit="\"$commit\""; else version="$release"; commit=null; fi \
 && if [ -n "$TAPISUI_BUILD" ]; then build="\"$TAPISUI_BUILD\""; else build=null; fi \
 && printf '{"component":"tapisui","version":"%s","release":"%s","commit":%s,"build":%s,"image_tag":"%s"}\n' \
      "$version" "$release" "$commit" "$build" "$TAPISUI_IMAGE_TAG" \
      > /usr/share/nginx/html/build.json
CMD ["nginx", "-g", "daemon off;"]
