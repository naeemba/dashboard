---
id: 1e53c3b3-500c-4578-862c-298e3536c8da
title: "Plain terminals start in the installed app: node-pty finds its spawn-helper from app.asar.unpacked"
column: Done
order: 16.870646766169155
priority: high
parent: null
branch: plain-terminals-start-in-the-installed-app
pullRequest: 629
createdAt: 2026-12-13T20:39:12.340Z
updatedAt: 2026-12-15T08:40:00.513Z
finishedAt: 2026-12-15T08:40:00.513Z
---

In the installed app every plain shell (New Terminal, likely the nvim view too) dies at once with exit code 127. dashboard.log has 24 in charge-keeper on 2026-12-13 and more in dashboard on Dec 9-10.

Root cause, reproduced: the pane host runs as plain `node /Applications/Dashboard.app/Contents/Resources/app.asar.unpacked/.vite/build/pane-host-entry.js`, so node-pty 1.1.0 is loaded from app.asar.unpacked. Its lib/unixTerminal.js:31 does `helperPath = helperPath.replace('app.asar', 'app.asar.unpacked')`, which turns the already-unpacked path into `.../app.asar.unpacked.unpacked/node_modules/node-pty/build/Release/spawn-helper`. That file does not exist, so pty.spawn throws `posix_spawnp failed.` To reproduce: `node -e 'require("/Applications/Dashboard.app/Contents/Resources/app.asar.unpacked/node_modules/node-pty").spawn("/bin/zsh",[],{cwd:"/tmp"})'`. In dev (`pnpm start`) there is no asar, so it works there.

The fix:
1. Make node-pty find spawn-helper when it is loaded from app.asar.unpacked. A `pnpm patch` of node-pty is the likely smallest fix: replace only an `app.asar` not already followed by `.unpacked`, and the same for `node_modules.asar`. First check whether a newer node-pty release already fixes it; if so, take that instead. Keep Electron's own path (loaded from app.asar) working.
2. src/main/panes/pane-host-server.ts:29 has a bare `catch {}` that drops the spawn error and only sends exit 127, so the log and the pane never say why. Carry the error's text (via failureText) to the app and log it, the way pane-shells.ts already does for its own spawn failure.

Add a test where a decision allows it. Update docs/panes in the same PR. Verifying in the packaged app needs a rebuild: say that, and never quit or restart the running app.

<!-- comment 2026-12-13T20:39:25.977Z -->

origin (naeemba/dashboard) refuses pushes from beny1993 with a 403. If the push is refused, leave the commits on the card's branch and report. Do not fork the repo or push anywhere else; main asks Benyamin.

<!-- comment 2026-12-15T08:40:00.477Z -->

Pull request #629 merged: Plain terminals start in the installed app: node-pty finds spawn-helper from app.asar.unpacked https://github.com/naeemba/dashboard/pull/629
