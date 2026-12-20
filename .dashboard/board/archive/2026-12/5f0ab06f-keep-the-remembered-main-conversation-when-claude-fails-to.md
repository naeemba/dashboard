---
id: 5f0ab06f-0bd9-4c20-b4bf-a66ac6ccd682
title: Keep the remembered main conversation when Claude fails to launch
column: Done
order: 431
priority: medium
parent: null
branch: keep-the-remembered-main-conversation-when
pullRequest: 512
createdAt: 2026-12-01T11:08:50.944Z
updatedAt: 2026-12-01T11:32:44.486Z
finishedAt: 2026-12-01T11:32:44.486Z
---

src/main/chat/chat-sessions.ts:304 forgets the project's remembered main conversation whenever the session throws before its first init (`opened.remembers && opened.live && !started`). That was meant for a resume that cannot start (transcript deleted, folder moved), but a launch failure takes the same path.

What happened on 2026-12-01: an install had no app.asar.unpacked/node_modules/@anthropic-ai/claude-agent-sdk-linux-x64/claude, so every main crashed with "Failed to find executable …/claude" before its init. The app then forgot the remembered conversation for dashboard (43c16374), new-crm (cb89e511), dotfiles (f0462308) and insta-experiences (610a2bd2), and each page came back on an empty chat. A reinstall later did it again to dashboard's stand-in chat 2b4f744b.

Ask: forget the remembered conversation only when the failure shows the resume itself is bad: the conversation's transcript is missing, or Claude says it found no conversation with that id. A launch failure keeps it: executable missing, spawn error, exit before init with any other stderr. Put the decision in a small module beside a .test.ts covering both kinds, and update the chat docs that describe forget-on-failure in the same PR.

<!-- comment 2026-12-01T11:18:04.819Z -->

Pull request #512 opened: Keep the remembered main conversation when Claude fails to launch https://github.com/naeemba/dashboard/pull/512

<!-- comment 2026-12-01T11:30:49.175Z -->

Review loop: converged, ready to merge. 1 round; the one finding was low: the stale field comment at slot-conversation.ts:27-28 now says the remembered conversation is forgotten only when the conversation it resumes is gone, and points to resume-failure.ts (0c1e1411). Final check accepted it; no conflicts with main; CI passed on the head commit.

<!-- comment 2026-12-01T11:32:44.454Z -->

Pull request #512 merged: Keep the remembered main conversation when Claude fails to launch https://github.com/naeemba/dashboard/pull/512
