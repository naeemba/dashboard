# Updates: history

One line per merged change: date and why.

- 2026-12-15 — The update dialog's Replace the terminals on another version row, while the pane
  host runs another build (panes-decision-3)
- 2026-12-16 — The app restarts onto a build put over its install (update.rebuilt), since a rebuild
  left the old app running and its terminals on another version to clear by hand (updates-rule-1)
- 2026-12-18 — The app no longer restarts onto a new install by itself: 2.78.0's release restarted
  it under working agents. The agent that installed it asks, and restarts it with
  `dashboard app restart` only on a yes (updates-rule-1, updates-decision-2)
- 2026-12-19 — On Linux the app restarts through a shell it spawns, not `app.relaunch()`: 2.78.0's
  restart left the no-new-privileges flag on the app and sudo refused to run in its terminals
  (updates-rule-2)
- 2026-12-23 — `updates.preReleases`, off: whether a check offers alphas and betas too, and versions
  ordered alpha.2, alpha.10, beta.1, 3.0.0, since v3's alphas come out beside 2.x's patches
  (updates-decision-3)
- 2026-12-25 — A download carries on after a drop, a quit or a restart, and the status bar says how
  far it is: a 45-minute one over a slow link failed and started over (updates-decision-4)
- 2026-12-26 — A drop while the disk is still opening the partial file no longer loses the bytes
  that came: that try counted as bringing nothing, so the download failed instead of asking for the
  rest
