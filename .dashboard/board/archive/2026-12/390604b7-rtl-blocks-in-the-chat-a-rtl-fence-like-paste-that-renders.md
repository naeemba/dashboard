---
id: 390604b7-a02b-45cb-a906-8e8719ceae89
title: "RTL blocks in the chat: a ```rtl fence (like ```paste) that renders Persian/Arabic text right-to-left, with copy buttons"
column: Done
order: 569
priority: medium
parent: null
branch: rtl-blocks-in-the-chat-a-rtl-fence-like-pas
pullRequest: 665
createdAt: 2026-12-13T15:46:03.701Z
updatedAt: 2026-12-19T20:59:18.688Z
finishedAt: 2026-12-19T20:59:18.688Z
---

Right-to-left text (Persian, Arabic, Hebrew) reads badly in the chat today: lines are laid out left-to-right, so punctuation lands on the wrong side and a Latin word or number inside a sentence scrambles the order around it.

Do it like the paste boxes of #622 (chat-decision-20):
- A fenced block tagged `rtl` (```rtl, or ```rtl <label>) renders as a box with dir="rtl", right-aligned, unicode-bidi: plaintext per line so a line that starts in Latin still lays out right; a Persian-friendly font stack (Vazirmatn or the system's) at a readable size; Latin runs and numbers inside stay in order.
- The same Copy (rich) and MD buttons as paste boxes, and the same Alt+Shift+C / Alt+Shift+M walk. Decide whether an rtl box is just a paste box with a direction (```paste <label> rtl) rather than a second kind: prefer one kind with an option if that is the smaller change.
- Rich copy carries dir="rtl" in its HTML so it pastes right-to-left into Google Docs, Notion, Slack, Jira.
- Also consider auto-detect: a paragraph of plain chat text whose first strong character is RTL gets dir="auto" without any fence. Cheap (dir="auto" on each paragraph) and may cover most cases on its own; check it first and say whether the fence is still needed.
- Main's prompt and workerInstructions get one line saying when to use it (as #622 did for paste), so it works in every project.
- Where it shows: main's chat and the /btw boxes; check worker screens too.

DOM behaviour is checked by hand in the app (no jsdom); the parsing of the fence and its options goes in a decision module with a test (workflow-rule-2). Update docs/chat and the help blurb if a key changes.

<!-- comment 2026-12-19T20:35:20.194Z -->

Pull request #665 opened: Draw Persian, Arabic and Hebrew text right to left, with an rtl paste box https://github.com/naeemba/dashboard/pull/665

<!-- comment 2026-12-19T20:59:07.720Z -->

Review loop converged, ready to merge. 3 rounds, 8 fixes, none rejected, nothing left open: rtl paragraphs and tables now sit at the right edge; only the outermost block gets a direction (so loose lists work); only blocks inside an rtl box are isolated; Vazirmatn weights are imported; the docs and comments now match. Merged main to clear a README.md conflict (84162a756). CI is green on the head commit.

<!-- comment 2026-12-19T20:59:18.657Z -->

Pull request #665 merged: Draw Persian, Arabic and Hebrew text right to left, with an rtl paste box https://github.com/naeemba/dashboard/pull/665
