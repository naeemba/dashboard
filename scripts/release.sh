#!/bin/sh
# Cut a release in one command, then install it here (docs/workflow, "How to release").
#
#   scripts/release.sh <major|minor|patch>    dispatch release.yml with the bump, watch it, install it
#   scripts/release.sh --resume <run id>      watch a run already started (or finished), install it
#
# It never quits, starts or restarts the running app (workflow-rule-1): rebuild.sh only swaps the
# installed build, and the new one shows on the next restart.
set -eu

cd "$(dirname "$0")/.."

# Every way out says "Stopped:". stop() says why; anything else that fails under set -e, a $(...) in an
# assignment included, gets the trap's line, which says where things stand and what to run next.
stopped=
next="nothing was dispatched."
stop() {
  stopped=1
  echo "Stopped: $*" >&2
  exit 1
}
trap '[ $? -eq 0 ] || [ -n "$stopped" ] || echo "Stopped: $next" >&2' EXIT

# GitHub's API drops a request now and then ('failed to get run: ... EOF'). A read is tried four times
# over about twenty seconds before it counts as failed. Never a dispatch: that could start two runs.
retry() {
  "$@" || { sleep 2 && "$@"; } || { sleep 5 && "$@"; } || { sleep 12 && "$@"; }
}

case "${1:-}" in
  major | minor | patch) mode=bump bump=$1 ;;
  --resume) [ -n "${2:-}" ] || stop "--resume takes the run id."; mode=resume run=$2 ;;
  *) stop "say which part moves: scripts/release.sh <major|minor|patch>, or --resume <run id>." ;;
esac

# Every refusal before anything is dispatched; scripts/release-checks.mjs says which and why.
retry git fetch --quiet --tags origin
branch=$(git symbolic-ref --quiet --short HEAD || true)
tree=clean
[ -z "$(git status --porcelain)" ] || tree=dirty
head=$(git rev-parse HEAD)
if [ "$head" = "$(git rev-parse origin/main)" ]; then relation=same
elif git merge-base --is-ancestor HEAD origin/main; then relation=behind
else relation=other
fi
refusal=$(node scripts/release-checks-step.mjs main "$mode" "$branch" "$tree" "$relation")
[ -z "$refusal" ] || stop "$refusal"

if [ "$mode" = bump ]; then
  # Every CI run on this commit (a re-run updates its run in place), waited on until all have finished.
  while :; do
    runs=$(retry gh run list --workflow ci.yml --commit "$head" --json status,conclusion)
    outcome=$(node scripts/release-checks-step.mjs ci "$runs")
    [ "$outcome" = pending ] || break
    [ -n "${waiting:-}" ] || echo "Waiting for CI to finish on $head"
    waiting=1
    sleep 15
  done
  case "$outcome" in
    green) ;;
    none) stop "CI has not run on $head yet." ;;
    *) stop "CI failed on $head (${outcome#failed }). Fix main first." ;;
  esac

  # The run this dispatch makes is the first newest run that was not there before. The poll is its own
  # retry, so its reads are not wrapped.
  newest() { gh run list --workflow release.yml --event workflow_dispatch --limit 1 --json databaseId --jq '.[0].databaseId // ""'; }
  before=$(retry newest)
  gh workflow run release.yml --ref main -f bump="$bump" \
    || stop "the dispatch failed. If a Release run started anyway in the Actions tab, run scripts/release.sh --resume <run id>; otherwise try again."
  for _ in $(seq 30); do
    run=$(newest) || run=
    [ -n "$run" ] && [ "$run" != "$before" ] && break
    sleep 2
  done
  [ -n "$run" ] && [ "$run" != "$before" ] || stop "dispatched, but no new Release run showed up in a minute. Find it in the Actions tab and run scripts/release.sh --resume <run id>."
fi

next="lost touch with GitHub on run $run, which may still be going (or the id is wrong). Try again: scripts/release.sh --resume $run."
read -r url sha <<RUN
$(retry gh run view "$run" --json url,headSha --jq '"\(.url) \(.headSha)"')
RUN
[ -n "$sha" ] || exit 1
echo "Watching $url"
# Polled rather than `gh run watch`, whose exit status cannot tell a failed run from a dropped
# connection; a dropped read here is one more retry.
while :; do
  state=$(retry gh run view "$run" --json status,conclusion)
  outcome=$(node scripts/release-checks-step.mjs run "$state")
  if [ "$outcome" = pending ]; then sleep 15; continue; fi
  [ "$outcome" != green ] || break
  # A first attempt failed only by legs GitHub gave no runner is re-run once (release-checks.mjs).
  jobs=$(retry gh run view "$run" --json attempt,jobs)
  legs=$(node scripts/release-checks-step.mjs runnerless "$jobs")
  [ -n "$legs" ] || break
  echo "GitHub gave $legs no runner; re-running the failed jobs once."
  gh run rerun "$run" --failed || break
  # The run reads as the finished first attempt until GitHub starts the second.
  for _ in $(seq 30); do
    [ "$(gh run view "$run" --json attempt --jq .attempt || echo 1)" = 1 ] || break
    sleep 2
  done
done
if [ "$outcome" != green ]; then
  failed=$(retry gh run view "$run" --json jobs --jq '[.jobs[] | select(.conclusion != "success" and .conclusion != "skipped" and .conclusion != null) | .name] | join(", ")') || failed=
  stop "the run failed in ${failed:-a job}, so the release stays a draft. Re-run the failed jobs, then scripts/release.sh --resume $run."
fi

next="run $run finished, but reading its release failed. Try again: scripts/release.sh --resume $run."
# The release a run made: the first stable tag on main after the commit it ran on. A pre-release tag
# run's commit is on no stable tag, and is not installed from here.
retry git fetch --quiet --tags origin
tag=$(git tag --merged origin/main --contains "$sha" --sort=v:refname 'v*' | sed '/-/d' | head -n 1)
[ -n "$tag" ] || stop "run $run released no version on main; a pre-release tag run is not installed from here."

# The release is out from here on; only the install here is left.
next="$tag is released, but installing it here failed above. Fix that, then scripts/release.sh --resume $run."
# Before the merge and the install: both rewrite files under an app running out of this checkout.
# rebuild.sh checks again, since it also runs alone.
node scripts/no-running-app.mjs
# A resume's main is behind by the release commit the run pushed; a bump's is too by now.
git merge --quiet --ff-only origin/main
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit
pnpm exec eslint .
pnpm test
# rebuild.sh stops unless the installed build carries this checkout's stamp.
scripts/rebuild.sh

release=$(retry gh release view "$tag" --json url --jq .url) || release="the Releases page"
echo
echo "Released $tag: $release"
echo "Restart the app when ready."
