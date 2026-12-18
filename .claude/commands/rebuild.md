---
description: Rebuild Dashboard and install it (/Applications on a mac, ~/.local/opt/dashboard on Linux, %LOCALAPPDATA%\Programs\Dashboard on Windows), then ask me before restarting onto it
allowed-tools: Bash(./scripts/rebuild.sh), Bash(dashboard pane list), Bash(dashboard job list)
model: sonnet
effort: low
---

Run `./scripts/rebuild.sh` and report what it printed.

The script installs dependencies from the lockfile (`pnpm install
--frozen-lockfile`), builds the app and swaps the new build into place:
`/Applications` on a mac, `~/.local/opt/dashboard` on Linux,
`%LOCALAPPDATA%\Programs\Dashboard` on Windows (Git Bash). It never launches,
quits or restarts anything: the running app stays on the build before it. On
Windows the running app holds its folder, so the script stops before the swap.

Once it installed the build, ask me whether to restart onto it now, and say what
a restart ends: run `dashboard pane list` and `dashboard job list` and name the
workers mid-turn and the jobs running or queued. Only on my yes in this
conversation run `dashboard app restart`: it runs the quit's save steps and
opens the new build, every pane coming back on its conversation. On a no,
nothing restarts; I restart it later myself.

If the script exits non-zero, stop. Do not build by hand, do not retry, do not quit
anything to clear the way. Tell me the reason it gave and leave it to me. A
lockfile out of date stops it with pnpm's message, before anything is built.
