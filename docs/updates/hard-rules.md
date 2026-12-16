# Updates: hard rules

## updates-rule-1: The app restarts only when the person picks Restart, or onto a rebuild

**Nothing restarts the app on its own: not a finished download, not a check.**
workflow-rule-1 keeps agents from restarting the app; this is the other half.
The person choosing the row is the point. A restart that came by itself would
kill whatever a pane the app runs itself was doing, in the middle of it.

The one exception is a build put over the install (`update.rebuilt`, asked for
on 2026-12-16): the person who ran `scripts/rebuild.sh` asked for the new
build, and a warning left to clear by hand was the cost of waiting. Only a new
install reaches it, never a channel, key or command.
