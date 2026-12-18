# Updates: history

One line per merged change: date and why.

- 2026-12-15 — The update dialog's Replace the terminals on another version row, while the pane
  host runs another build (panes-decision-3)
- 2026-12-16 — The app restarts onto a build put over its install (update.rebuilt), since a rebuild
  left the old app running and its terminals on another version to clear by hand (updates-rule-1)
- 2026-12-18 — The app no longer restarts onto a new install by itself: 2.78.0's release restarted
  it under working agents. The agent that installed it asks, and restarts it with
  `dashboard app restart` only on a yes (updates-rule-1, updates-decision-2)
