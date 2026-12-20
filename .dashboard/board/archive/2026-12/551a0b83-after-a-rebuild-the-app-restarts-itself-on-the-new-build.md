---
id: 551a0b83-67dd-4f3e-bc50-b146862c99db
title: After a rebuild the app restarts itself on the new build, terminals included
column: Done
order: 547
priority: medium
parent: null
branch: after-a-rebuild-the-app-restarts-itself-on
pullRequest: 644
createdAt: 2026-12-16T09:04:17.621Z
updatedAt: 2026-12-16T10:51:50.797Z
finishedAt: 2026-12-16T10:51:50.797Z
---

Benyamin asked (2026-12-16): after scripts/rebuild.sh installs a new build, the app should restart on it by itself, and the terminals should move to the new build too. No 'Terminals run on another version · Ctrl+Shift+G' warning should be left to clear by hand.

Today: rebuild.sh never launches or quits the app (workflow-rule-1). After a restart, the old build's pane host keeps running while it holds shells (panes-decision-3). Replacing it is the updates dialog's row, two Enters, and every pane then waits for an Enter. Starting the panes again by itself was turned down there. Benyamin now asks for it, so this card reverses that part of the decision: record the change in docs/panes/decisions.md and history, and update docs/updates/README.md.

Wanted:
1. Once a new build is installed, the running app restarts onto it. Pick the trigger, for example rebuild.sh asking the running app to restart through the dashboard command, or the app noticing its install was replaced. Never kill the app from the script with kill or pkill.
2. When the app starts and finds another build's pane host holding shells, it replaces the host and starts every pane again by itself. An agent pane resumes its conversation, as Enter does today; a shell pane starts its shell. Running jobs end; say so in the docs.
3. Keep the hand row (Ctrl+Shift+G) for a host it could not replace.

workflow-rule-1 ('never quit, kill, restart or replace the running Dashboard app') is for agents and stays. Benyamin asked for the app's own restart after a rebuild; make sure the change gives an agent no other way to restart the app. Update the help dialog if a key or row changes.

<!-- comment 2026-12-16T09:21:38.802Z -->

Pull request #644 opened: After a rebuild the app restarts itself on the new build, terminals included https://github.com/naeemba/dashboard/pull/644

<!-- comment 2026-12-16T10:51:50.765Z -->

Pull request #644 merged: After a rebuild the app restarts itself on the new build, terminals included https://github.com/naeemba/dashboard/pull/644
