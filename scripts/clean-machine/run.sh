#!/bin/sh
# Installs the app's .deb on a clean machine (a container with no Claude) and uses it there with the scripted
# stand-in agent, once for each version of ACP. docs/workflow/README.md#the-clean-machine says what it does.
# usage: run.sh [<file.deb>] [<version of ACP>...]
set -eu
here=$(cd "$(dirname "$0")" && pwd)
repository=$(cd "$here/../.." && pwd)
case "${1:-}" in
  *.deb) deb=$1; shift ;;
  *) deb=$(ls -t "$repository"/out/make/deb/x64/*.deb | head -1) ;;
esac
[ $# -gt 0 ] || set -- 1 2
image="dashboard-clean-machine:$$"
results="$repository/out/clean-machine"
context=$(mktemp -d)
trap 'rm -rf "$context"; docker image rm --force "$image" > /dev/null 2>&1 || true' EXIT
trap 'exit 130' INT TERM

cp "$here/Dockerfile" "$here/opencode" "$context/"
cp "$deb" "$context/dashboard.deb"
mkdir -p "$context/stand-in/node_modules/@agentclientprotocol" "$context/driver/clean-machine" "$context/driver/performance"
cp "$repository/src/main/testing/stand-in-agent.ts" "$context/stand-in/"
echo '{"type":"module"}' > "$context/stand-in/package.json"
# The two packages the stand-in is built on; it is run by plain node.
cp -RL "$repository/node_modules/@agentclientprotocol/sdk" "$context/stand-in/node_modules/@agentclientprotocol/sdk"
cp -RL "$repository/node_modules/zod" "$context/stand-in/node_modules/zod"
cp "$here"/*.mjs "$context/driver/clean-machine/"
cp "$repository"/scripts/performance/*.mjs "$context/driver/performance/"
docker build --quiet --tag "$image" "$context" > /dev/null

# Side by side: they share nothing but the image.
running=
for version in "$@"; do
  rm -rf "$results/$version"
  mkdir -p "$results/$version"
  chmod 777 "$results/$version"
  # What a container takes away and a machine has: user namespaces and a /proc of one's own, which the app's
  # sandbox and Chromium's are made of.
  # The limit is for a window that is there and never answers; a run takes seconds. In the foreground, or
  # Ctrl+C would not reach the container.
  timeout --foreground 600 docker run --rm --init --shm-size 1g --env "ACP_VERSION=$version" --volume "$results/$version:/results" \
    --security-opt seccomp=unconfined --security-opt apparmor=unconfined --security-opt systempaths=unconfined \
    "$image" &
  running="$running $!"
done
failed=0
for run in $running; do wait "$run" || failed=1; done
exit $failed
