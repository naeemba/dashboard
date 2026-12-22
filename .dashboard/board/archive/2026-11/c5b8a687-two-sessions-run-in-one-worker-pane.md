---
id: c5b8a687-bb59-4240-9325-5893c94c0ad2
title: Two sessions run in one worker pane
column: Done
order: 16.378109452736318
priority: high
parent: null
createdAt: 2026-11-09T16:12:43.137Z
updatedAt: 2026-11-09T18:56:07.667Z
finishedAt: 2026-11-09T18:56:07.667Z
---

2026-11-09: card 7e7219dd's worktree (pane 0:3) had two Claude sessions named dashboard-terminal-4 at once: [bcbe2b] started first and busy, [af80ae] started 4 minutes later, which found the other and committed cd32e2ff before standing down. At the same time ListAgents showed other worker names freshly started and idle (dashboard-terminal-2 [c0a14a], dashboard-terminal-3 [0bbf8c]) for panes that had just been released or merged. Suspects: pane 0:3 was released after #273 merged and claimed again at once for Audit 6 (same pane number, same worker name), and the old screen session lived on in the screen host and was resumed or kept answering under the pane's name; or a restore resumed a worker whose screen-host session was still running (#226 + #235). Find which, with a test of the decision that lets a second session start for a pane, and make it impossible: one live session per pane, the old one stopped (and its scope, #255) before a new one starts. Docs: workers README, history.

<!-- comment 2026-11-09T16:19:28.820Z -->

User, 2026-11-09: the machine ran out of memory and CPU just before (eight workers running tests at once, no systemd scopes installed yet). Likely path: earlyoom (tuned to kill node first) or the OOM killer took the screen host's node process or its socket, the app fell back to running the worker in-app (workers-decision-6: no host -> in the app) while the host's session lived on, giving two sessions per pane. Check that fallback: it must not start a second session while a host session for that pane may still be alive.

<!-- comment 2026-11-09T16:23:55.959Z -->

Evidence, 19:55: four SDK claude processes have parent pid 1 (orphaned), each in a worker worktree: 7e7219dd (16 min, 286MB), 54bfe7fe (20 min), f69bb3f4 (25 min), 4f2abb7e (69 min). Their parent (the screen host, or the app before the OOM) died and they kept running, while the panes for those cards also have sessions. Likely: the screen host was killed under memory pressure, its sessions lived on unparented, and the app started new ones. Fix both ends: the screen host's sessions die with it (or are re-adopted when a host starts again), and no second session starts for a pane whose old one may be alive.

<!-- comment 2026-11-09T16:24:33.738Z -->

Correction to the previous comment: parent pid 1 is not evidence of a duplicate. Pid 965649 is the live worker that just reported PR #276 (its message socket is 965649.sock), so these SDK processes are reparented live sessions (the screen host detaches them, or the host restarted). Check which of them have a second session for the same pane before concluding anything.

<!-- comment 2026-11-09T16:55:40.416Z -->

Found, 2026-11-09: earlyoom SIGKILLed the screen host (pid 2397562) and the pane host at 19:39:42 (journalctl -u earlyoom). A host's SDK claude processes share its process group and get no signal when it dies, so they ran on with parent pid 1 (comment #2's four). The next start for the pane launched a new host, which knew nothing of them and resumed the same conversation: two sessions per pane. Second path, same outcome: a host that starts removes the socket before listening, so a host launched while another lived (an app connect that missed under load) took its socket and ran a second copy of each worker it was asked for. Reproduced both on a demo host (temp HOME, user data and socket, a fake claude): 2 live sessions for one pane each time. Fix: a host starting first checks no host answers on the socket, then kills the process group of the host recorded in a pid file when that pid is dead; the app's in-app fallback refuses while a host answers and ends a dead host's group before it runs one in the app.
