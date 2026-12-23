---
description: Cut a Dashboard release with the bump the user names (/release alpha), install it here, then ask before restarting onto it
argument-hint: <alpha|beta|major|minor|patch>
disable-model-invocation: true
allowed-tools: Bash(./scripts/release.sh:*), Bash(dashboard pane list), Bash(dashboard job list)
model: sonnet
effort: low
---

Run `./scripts/release.sh $ARGUMENTS` from the top of this repository and report what it printed:
the version and the release URL, or the reason it stopped. It releases the checked-out branch: main,
or `2.x` for a patch of it, which is published but not installed here, so there is nothing to
restart.

Once it installed the release, ask the user whether to restart onto it now, and say what a restart
ends: run `dashboard pane list` and `dashboard job list` and name the workers mid-turn and the jobs
running or queued. Only on their yes in this conversation run `dashboard app restart`; on a no,
nothing restarts.

Run it only because the user typed `/release` just now. A release publishes to everyone who
downloads the app, so it is never chained onto a merge, never started on your own judgement, and
never retried without being asked. If no bump was given, ask which one (alpha, beta, major, minor or
patch); do not pick one.

A stop listing pull requests the README did not follow is the user's call: they update README.md
in a pull request, or say it needs nothing, and only then run it again with `--readme-ok` after the
bump.

If the script stops, stop with it. Do not dispatch the workflow by hand, do not switch branches or
fix one to get past a refusal, and do not quit or restart the running app. Say the reason it gave
and leave it to the user. A run that stopped on a failed leg is finished later with
`./scripts/release.sh --resume <run id>`, once the user has re-run the failed jobs.
