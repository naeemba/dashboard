#!/bin/sh
# Cut a release in one command, then install it here (docs/workflow, "How to release").
#
#   scripts/release.sh <bump>                 dispatch release.yml with the bump, watch it, install it
#   scripts/release.sh <bump> --readme-ok     the same, past a README.md the changes since the last tag left alone
#   scripts/release.sh --resume <run id>      watch a run already started (or finished), install it
#
# On main the bump is alpha, beta, major, minor or patch. On a maintenance branch (2.x) it is patch, and
# the release is published but not installed: this machine may run a newer build from main
# (workflow-decision-21).
#
# It never quits, starts or restarts the running app (workflow-rule-1): rebuild.sh only swaps the
# installed build, and its last lines tell the agent to ask the person before `dashboard app restart`.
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

readme_ok=
case "${1:-}" in
  alpha | beta | major | minor | patch)
    mode=bump bump=$1
    case "${2:-}" in
      '') ;;
      --readme-ok) readme_ok=1 ;;
      *) stop "unknown option $2; the only one is --readme-ok." ;;
    esac
    ;;
  --resume) [ -n "${2:-}" ] || stop "--resume takes the run id."; mode=resume run=$2 ;;
  *) stop "say which part moves: scripts/release.sh <alpha|beta|major|minor|patch>, or --resume <run id>." ;;
esac

# Every refusal before anything is dispatched; scripts/release-checks.mjs says which and why.
retry git fetch --quiet --tags origin
branch=$(git symbolic-ref --quiet --short HEAD || true)
tree=clean
[ -z "$(git status --porcelain)" ] || tree=dirty
head=$(git rev-parse HEAD)
# A branch origin has no copy of reads as other; the check refuses its name before it reads this.
if [ "$head" = "$(git rev-parse --quiet --verify "origin/$branch")" ]; then relation=same
elif git merge-base --is-ancestor HEAD "origin/$branch" 2>/dev/null; then relation=behind
else relation=other
fi
refusal=$(node scripts/release-checks-step.mjs branch "$mode" "$branch" "$tree" "$relation")
[ -z "$refusal" ] || stop "$refusal"

if [ "$mode" = bump ]; then
  # Asked by the workflow again, which bumps to the answer; asked here so a refusal starts no run.
  version=$(node scripts/release-checks-step.mjs next "$branch" "$bump")
  case "$version" in "stop "*) stop "${version#stop }" ;; esac

  # A user-facing change since the last release with README.md left alone (workflow-decision-18).
  if [ -z "$readme_ok" ]; then
    last=$(node scripts/release-checks-step.mjs previous "$bump")
    refusal=$(node scripts/release-checks-step.mjs readme "$last")
    [ -z "$refusal" ] || stop "$refusal"
  fi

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
    *) stop "CI failed on $head (${outcome#failed }). Fix $branch first." ;;
  esac

  # The run this dispatch makes is the first newest run that was not there before. The poll is its own
  # retry, so its reads are not wrapped.
  newest() { gh run list --workflow release.yml --branch "$branch" --event workflow_dispatch --limit 1 --json databaseId --jq '.[0].databaseId // ""'; }
  before=$(retry newest)
  echo "Releasing v$version from $branch"
  gh workflow run release.yml --ref "$branch" -f bump="$bump" \
    || stop "the dispatch failed. If a Release run started anyway in the Actions tab, run scripts/release.sh --resume <run id>; otherwise try again."
  for _ in $(seq 30); do
    run=$(newest) || run=
    [ -n "$run" ] && [ "$run" != "$before" ] && break
    sleep 2
  done
  [ -n "$run" ] && [ "$run" != "$before" ] || stop "dispatched, but no new Release run showed up in a minute. Find it in the Actions tab and run scripts/release.sh --resume <run id>."
fi

next="lost touch with GitHub on run $run, which may still be going (or the id is wrong). Try again: scripts/release.sh --resume $run."
read -r url sha ran_on <<RUN
$(retry gh run view "$run" --json url,headSha,headBranch --jq '"\(.url) \(.headSha) \(.headBranch)"')
RUN
[ -n "$sha" ] || exit 1
# A resume from the wrong branch would look for the release there; a pushed tag's run is on the tag.
[ "$ran_on" = "$branch" ] || stop "run $run ran on $ran_on, not $branch. A release is resumed from the branch it was cut from; a pre-release tag tried out from another is not installed from here."
echo "Watching $url"
# Polled rather than `gh run watch`, whose exit status cannot tell a failed run from a dropped
# connection; a dropped read here is one more retry.
while :; do
  state=$(retry gh run view "$run" --json status,conclusion,jobs)
  outcome=$(node scripts/release-checks-step.mjs run "$state")
  [ "$outcome" = pending ] || break
  sleep 15
done
# A run whose only failures are legs GitHub gave no runner is published without them, and the Release
# retry workflow re-runs those legs (workflow-decision-17); any other failed job leaves it unfinished.
late=
if [ "$outcome" != green ]; then
  broken=$(node scripts/release-checks-step.mjs broken "$state")
  late=$(node scripts/release-checks-step.mjs runnerless "$state")
  [ -z "$broken" ] && [ -n "$late" ] \
    || stop "the run failed in ${broken:-a job}, so the release is not finished. Re-run the failed jobs, then scripts/release.sh --resume $run."
fi

next="run $run finished, but reading its release failed. Try again: scripts/release.sh --resume $run."
# The release a run made: the tag on this branch whose commit is the one right after the commit it ran on.
retry git fetch --quiet --tags origin
tag=$(git for-each-ref --merged "origin/$branch" --format='%(refname:short) %(parent)' 'refs/tags/v*' | sed -n "s/ $sha\$//p")
[ -n "$tag" ] || stop "run $run released no version on $branch."

# What the last lines say on either way out.
release=$(retry gh release view "$tag" --json url --jq .url) || release="the Releases page"
released() {
  echo
  echo "Released $tag: $release"
  [ -z "$late" ] || echo "Released without $late, which GitHub gave no runner: the Release retry workflow keeps re-running it, and its files join the release when it builds."
}
if [ "$branch" != main ]; then
  released
  echo "Not installed here: a release from $branch reaches an install through its update check."
  exit 0
fi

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

released
echo "The running app still runs the build before it: ask the person before restarting, as the lines above say."
