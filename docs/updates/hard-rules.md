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

## updates-rule-2: On Linux a restart never goes through app.relaunch()

**The app restarts itself on Linux through a detached shell it spawns, which
waits for it to exit and then starts it again (`src/main/update/relaunch.ts`),
never through Electron's `app.relaunch()`.** Electron starts its relauncher
through Chromium's `LaunchProcess`, which sets `PR_SET_NO_NEW_PRIVS` on it, and
the new app inherits the flag, as does every pane host, shell and agent it
starts. After 2.78.0's restart (2026-12-18), `sudo` failed in every terminal of
the app: "The 'no new privileges' flag is set, which prevents sudo from running
as root." The flag is inherited and cannot be cleared: an app started that way
keeps it through every restart it makes, and only a quit and a launch from
outside the app clears it.
