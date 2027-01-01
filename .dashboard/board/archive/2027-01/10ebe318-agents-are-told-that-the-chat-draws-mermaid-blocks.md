---
id: 10ebe318-fbae-4e60-b7b0-12b37e5e2998
title: Agents are told that the chat draws mermaid blocks
column: Done
order: 869
priority: medium
milestone: Chat diagrams
parent: null
branch: agents-are-told-that-the-chat-draws-mermaid
pullRequest: 891
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-31T12:24:48.513Z
updatedAt: 2027-01-01T13:54:39.743Z
finishedAt: 2027-01-01T13:54:06.066Z
---

**What:** Agents only use diagrams well if they know the chat draws them. Each one whose conversation is drawn as a chat gets a sentence or two saying so, with advice on size, direction and colours.

**Done when:**
14. Every agent whose conversation the app draws as a chat is told, in a sentence or two: a `mermaid` block in a chat message is drawn as a diagram, and nowhere else in the app; keep one to about 15 boxes, top to bottom, with an overview first and one diagram per part when there is more; set no colours; to change a diagram, write the whole of it again. A test holds this for both places the app keeps such texts: Claude's (`src/main/workers/dispatch.ts`) and every other agent's (`src/main/agents/instructions/agent-instructions.ts`).
15. A Claude worker running in a terminal is not told, since a terminal shows the code.
16. This is advice. A larger diagram, or one with colours, is still drawn.
20 (its part). The help dialog and docs/chat describe what this task adds, where the docs describe what agents are told.

**Not included:** refusing or changing a diagram that ignores the advice.

**Spec:** docs/chat/diagrams-spec.md (pull request #881). The numbers are its requirements. Research: the comments of card 164202cf-ba40-4734-a7ca-66d2b6381d34.

**After:** f49cbcb2-a87d-4bcd-a728-18a3d32f794b

<!-- comment 2027-01-01T13:19:59.349Z -->

Spec check: nothing here needs an answer from the person, and no two requirements conflict. No files changed, nothing to commit; code read only, no tests run. The task this one waits for, #884, is on this branch.

For the builder, where the obvious way breaks a requirement:

1. Terminal workers (15). `workerInstructions` in dispatch.ts is one text for both kinds of Claude worker: the screen (chat-sessions.ts:283) and the terminal (`workerFlags`, on start and on resume). Adding the line beside PASTE_BLOCKS_RULE would tell terminal workers too, and they would answer in Mermaid code nobody sees drawn. The text has to know which kind it is for.
2. Tests (14, 15). Testing the sentence alone would miss a door. Check that it is in `mainPrompt` (the manager's folder too) and in the screen worker's text, and that it is absent from both `workerArguments` and `workerResumeArguments`. No test in src/main/chat/*.test.ts mentions the system prompt, so nothing yet catches chat-sessions.ts passing the terminal's text; make that hard to get wrong. Existing tests in dispatch.test.ts (`describe('workerInstructions')`) compare the terminal's text with `workerInstructions(a, b)`, so the two-argument call is best left as the terminal's.
3. Other agents (14). In agentInstructions, add a part with no `needs`, for main, manager and worker, read-only too. Do not tie it to `reachesApp`: that says whether the session has a line to the app, not whether it is drawn. A session from `dashboard agent start` is in no pane and prints JSON; telling it as well is harmless and the spec does not forbid it. agent-instructions.test.ts refuses agent names and tool names in these texts.
4. One wording. Both places can use one constant in src/shared/chat, as PASTE_BLOCKS_RULE does, so they cannot drift apart. PASTE_BLOCKS_RULE itself is not told to the runner's agents today; that is not this task.
5. Help (20). The Claude screen's blurb already says "Mermaid blocks are drawn as diagrams" and is at exactly 60 words, the limit a test holds. This task changes no key or screen, so the help needs no new text.
6. Docs (20). docs/chat: chat-decision-26 and the README. Also docs/agents/README.md "Instructions and guides". docs/workers/README.md (lines 8-13) and workers-decision-24 describe `workerInstructions` as the one append for terminal and screen alike, as does the comment above it in dispatch.ts; correct what stops being true.

<!-- comment 2027-01-01T13:20:04.063Z -->

Ship passed: The spec can be built as written: nothing needs an answer from the person and no requirements conflict. The main trap, in the card's comment: Claude workers on a screen and in a terminal share one text (workerInstructions), so adding the sentence there would tell terminal workers too, against requirement 15.

<!-- comment 2027-01-01T13:30:07.000Z -->

Built in ab480e97c, pull request #891. One text, DIAGRAM_RULE (src/main/chat/diagram-rule.ts), goes to main, the manager and screen workers (dispatch.ts) and to the other agents in a pane (agent-instructions.ts). workerInstructions now requires 'screen' or 'terminal'; terminal workers are not told, on start or resume. Docs updated in docs/chat, docs/agents and docs/workers; the help dialog needed no change. pnpm check passes, and both new tests fail when the behaviour is broken.
For the reviewer:
- Against the spec check's advice, the other agents' text is tied to reachesApp, so a session from 'dashboard agent start' (no pane, no chat) is not told. The cost: if the app could open no local address for its line (it reports that as an error), an agent in a pane is not told either.
- Not tested: that chat-sessions.ts passes 'screen' (wiring, workflow-rule-2).
- Not tried in the running app, which needs a rebuild and restart first.

<!-- comment 2027-01-01T13:30:11.917Z -->

Doing passed: Every agent drawn as a chat is told that mermaid blocks are drawn, with the advice on size, direction and colours, and terminal workers are not; pull request #891 is open and pnpm check passes. Two small points for the reviewer are in the card's comment.

<!-- comment 2027-01-01T13:30:20.231Z -->

Pull request #891 opened: [Feature] Tell agents that the chat draws mermaid blocks https://github.com/naeemba/dashboard/pull/891

<!-- comment 2027-01-01T13:53:34.105Z -->

Review loop on #891: ready to merge at 232db294e, all CI checks pass, no conflict with main. The code meets 14, 15, 16 and its part of 20.
Fixed: docs/chat/README.md listed diagram-rule.ts under 'What is drawn'; it is now under 'Main's half' (232db294e, docs only).
Dropped by the review, not posted: the tie to reachesApp in agent-instructions.ts. An agent in a pane misses the advice only if the app can open no local port at all, which it reports as an error, and only the advice is lost.
Card made: 5935fe5d-8901-4815-8812-2d7fd9c5a9d7 (Backlog, not started): the runner's agents are not told about paste blocks. That gap was there before this request.
Not checked: no test catches chat-sessions.ts passing 'terminal' instead of 'screen' (the line is correct today), and it was not tried in the running app, which needs a rebuild and restart.

<!-- comment 2027-01-01T13:53:39.329Z -->

Review passed: Pull request #891 is ready to merge: the review found nothing that must be fixed, its one docs suggestion is fixed in 232db294e, and all CI checks pass. Not tried in the running app, which needs a rebuild and restart.

<!-- comment 2027-01-01T13:54:39.743Z -->

Pull request #891 merged: [Feature] Tell agents that the chat draws mermaid blocks https://github.com/naeemba/dashboard/pull/891
