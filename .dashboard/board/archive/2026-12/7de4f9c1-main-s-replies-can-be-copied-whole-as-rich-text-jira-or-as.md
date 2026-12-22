---
id: 7de4f9c1-ebda-4eaf-a1cc-a849d8a57ad4
title: "Main's replies can be copied whole: as rich text (Jira) or as markdown (Notion, Slack)"
column: Done
order: 16.865671641791046
priority: high
parent: null
branch: main-s-replies-can-be-copied-whole-as-rich
pullRequest: 622
createdAt: 2026-12-09T11:18:22.237Z
updatedAt: 2026-12-09T12:36:13.316Z
finishedAt: 2026-12-09T12:36:13.316Z
---

The person asks main for a ticket body, a QA guide and the like, then selects the text by hand to copy it, which goes wrong (selection misses or grabs too much). They want two copy actions on top of such a reply:
- Copy: rich text (HTML on the clipboard, with a plain-text fallback), which pastes formatted into Jira.
- Copy as markdown: the reply's markdown source, for Notion and Slack.

Settle and record as a chat decision which replies carry them (every main reply, shown on hover/selection, is simplest; or only long ones) and where the markdown source comes from (the message's own text, not the rendered DOM). Keyboard first (conventions-rule-1): both are reachable without the mouse, e.g. on the selected reply, as rows/keys in src/shared/keys/actions.ts with help.ts updated (keys-rule-2). A decision module with a test for what each copy produces (workflow-rule-2). README line for what a person sees.

Same files as the chat-pane card shipped before it (chat-entries.ts, chat.css): built on top of it.

<!-- comment 2026-12-09T11:53:41.121Z -->

Pull request #622 opened: Chat: copy a message of Claude's whole, as rich text or markdown https://github.com/naeemba/dashboard/pull/622

<!-- comment 2026-12-09T11:58:39.727Z -->

Design change from the person (2026-12-09), on the same PR #622: copy is per pasteable PART of a message, not per message. A ticket reply holds Summary, Description, etc.; each part is a formatted box with its own Copy (rich text, Jira) and MD (markdown, Notion/Slack) on top. Marking: the agent writes each pasteable part as a fenced block tagged `paste <label>` (e.g. ```paste Summary); the chat draws it as a box headed by the label, its content rendered as markdown, with the two buttons; the rest of the message stays ordinary text. Remove the per-message corner buttons. Keys copy the selected box (keyboard first). Instructions: every Claude session the app starts, in every project (main's prompt and the worker system prompt, workerInstructions), gets one line: write text meant for pasting elsewhere (ticket fields, QA guides, messages) as ```paste <label> blocks, one per destination field. Update chat-decision-20, docs and README.

<!-- comment 2026-12-09T12:05:43.000Z -->

Review loop converged in 1 round, ready to merge. Fixed 3 findings: decisions.md no longer claims the rich copy leaves highlighting out (f17651bf); ReplyCopy is derived from ChatCommand (643e09e4); the copied notice is a tested function in chat-reply-copy.ts, shared by both copy commands (055f513d). None rejected, nothing open, no conflicts with main, CI green on the head commit.

<!-- comment 2026-12-09T12:12:02.417Z -->

Redesign done on #622 (6503368c, 8b-simplify follow-up): copy is per paste box. A fenced `paste <label>` block draws as a box headed by its label with Copy (rich text) and MD (markdown); Alt+Shift+C/M press them on the selected message's boxes in turn. Corner buttons removed. PASTE_BLOCKS_RULE (src/shared/chat/chat-paste.ts) appended to mainPrompt and workerInstructions. chat-decision-20, chat README, history, root README and PR body updated. pnpm check: tests and typecheck passed, the markdown wrap fixed after. Not merged; DOM unchecked by hand.

<!-- comment 2026-12-09T12:35:21.070Z -->

Second review loop on the paste-box redesign converged in 2 rounds, ready to merge. 5 findings fixed in 9d37d38f: the paste keys' notice and stale comments, paste boxes in the /btw sheet now get their copy buttons, PASTE_BUTTONS folded into PASTE_FACES, renderMarkdown paste tests moved to chat-markdown.test.ts, README wording. None rejected, nothing open, no conflicts, CI green on the head commit.

<!-- comment 2026-12-09T12:36:13.278Z -->

Pull request #622 merged: Chat: paste boxes, each copied as rich text or markdown https://github.com/naeemba/dashboard/pull/622
