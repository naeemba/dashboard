# Updates: hard rules

## updates-rule-1: The app restarts only when the person asks

**Nothing restarts the app on its own: not a finished download, not a check,
not a build installed over it.** workflow-rule-1 keeps agents from restarting
the app; this is the other half. The person choosing is the point. A restart
that came by itself would kill whatever a pane the app runs itself was doing,
in the middle of it.

The person asks by picking Restart in the updates dialog, or by saying yes in
the conversation of the agent that installed a build, which then sends
`dashboard app restart` (`update.rebuilt`, updates-decision-2). That command is
the only door an agent restarts the app through, and it is refused unless a
new build is installed over the running one. From 2026-12-16 to 2026-12-18 the
app restarted onto a new install by itself; 2.78.0's release restarted it under
working agents and ended their jobs.
