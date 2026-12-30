#!/bin/sh
# Start a demo instance of this checkout's build, never the installed app: its own HOME (so its own
# settings, projects.yaml and ~/.claude), its own user data, on the headless Wayland socket
# $DEMO_WAYLAND_DISPLAY, else wl-perf, which README.md's weston line starts. DevTools listen on ports the
# system picks, printed on stderr ("DevTools listening on" the renderer's, "Debugger listening on"
# main's), so demos in other worktrees never collide on one. Every CLAUDE_*,
# DASHBOARD_* and ANTHROPIC_* variable of the shell it is run from is dropped, so its panes cannot reach
# that session, and its Agent SDK sessions call no model unless the staged HOME holds a login
# (stage-screenshots.sh copies yours in; stage-demo.sh does not) or names the stand-in model
# (stage-day.mjs).
# usage: launch-demo.sh <demo folder made by stage-demo.sh, stage-day.mjs or stage-screenshots.sh>
set -eu
demo=$(cd "$1" && pwd)
repo=$(cd "$(dirname "$0")/../.." && pwd)
export HOME="$demo/home" XDG_CONFIG_HOME="$demo/home/.config" WAYLAND_DISPLAY="${DEMO_WAYLAND_DISPLAY:-wl-perf}"
unset DISPLAY AI_AGENT
for name in $(env | grep -o '^\(CLAUDE\|DASHBOARD\|ANTHROPIC\)[A-Z_]*'); do unset "$name"; done
# What's new read as already shown up to a far-off date, so it opens over no picture and takes no
# measurement's keys: a saved session with no record shows the build's whole list (entriesToShow in
# src/shared/app/whats-new.ts).
[ -f "$demo/userdata/whats-new.json" ] \
  || echo '{"newest":{"commit":"staged","time":"9999-01-01T00:00:00Z"}}' > "$demo/userdata/whats-new.json"
cd "$repo"
node scripts/node-pty-built.mjs
exec ./node_modules/.bin/electron . --user-data-dir="$demo/userdata" --ozone-platform=wayland \
  --remote-debugging-port=0 --inspect=0
