---
description: Rebuild Dashboard and install it (/Applications on a mac, ~/.local/opt/dashboard on Linux, %LOCALAPPDATA%\Programs\Dashboard on Windows); the running app restarts onto it by itself
allowed-tools: Bash(./scripts/rebuild.sh)
model: sonnet
effort: low
---

Run `./scripts/rebuild.sh` and report what it printed.

The script installs dependencies from the lockfile (`pnpm install
--frozen-lockfile`), builds the app and swaps the new build into place:
`/Applications` on a mac, `~/.local/opt/dashboard` on Linux,
`%LOCALAPPDATA%\Programs\Dashboard` on Windows (Git Bash). It never launches or
quits anything itself: the running app sees its install replaced within seconds
and restarts onto it, its terminals included, so the session that ran this ends
with the restart and comes back on its conversation. On Windows the
running app holds its folder, so the script stops before the swap.

If the script exits non-zero, stop. Do not build by hand, do not retry, do not quit
anything to clear the way. Tell me the reason it gave and leave it to me. A
lockfile out of date stops it with pnpm's message, before anything is built.
