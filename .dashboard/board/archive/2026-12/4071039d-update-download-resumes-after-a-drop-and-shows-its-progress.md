---
id: 4071039d-c988-48dd-9f5a-efdb7ea5455b
title: Update download resumes after a drop and shows its progress
column: Done
order: 782
priority: medium
parent: null
branch: update-download-resumes-after-a-drop-and-sh
pullRequest: 784
assignee: benyamin chehrazi
agent: terminal 2
createdAt: 2026-12-25T17:50:38.592Z
updatedAt: 2026-12-25T18:39:23.147Z
finishedAt: 2026-12-25T18:39:17.844Z
---

Benyamin's update downloads crawl at about 85–130 KB/s through his Tailscale exit node, which limits each connection. A 45-minute attempt failed with 'terminated' and started over from zero. The updater is src/main/update/install.ts, download(): Node fetch, one connection, no resume. GitHub answers Range requests with 206.

Do:
1. Keep the partial file and resume it with a Range request after a drop, a quit or a restart. Fall back to a fresh download if the server answers 200 or the asset changed (size or version differs).
2. Show the download's progress (percentage or MB of MB) in the status line, so a slow download doesn't look stuck.
3. Clean up partial files of versions other than the one being fetched (a 228 MB v2.81.0 partial sits in updates/).

Out of scope: parallel range downloads. Docs: the update feature's README.

<!-- comment 2026-12-25T17:58:18.289Z -->

Pull request #784 opened: Resume an update download after a drop and show its progress https://github.com/naeemba/dashboard/pull/784

<!-- comment 2026-12-25T18:39:17.636Z -->

Pull request #784 merged: Resume an update download after a drop and show its progress https://github.com/naeemba/dashboard/pull/784

<!-- comment 2026-12-25T18:39:23.074Z -->

Pull request #784 merged: Resume an update download after a drop and show its progress https://github.com/naeemba/dashboard/pull/784
