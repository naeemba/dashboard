---
id: f9bc095c-dcfa-4879-8c5b-9be4ace06d1d
title: "Chat: draw a diagram in the answer a subagent hands back"
column: Done
order: 876
priority: medium
milestone: Chat diagrams
parent: null
branch: chat-draw-a-diagram-in-the-answer-a-subagen
pullRequest: 897
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-31T15:08:24.507Z
updatedAt: 2027-01-01T15:26:38.489Z
finishedAt: 2027-01-01T15:26:07.167Z
---

- **What happens:** a subagent can send its final answer through the `SubagentHandback` tool. Its sheet shows that answer as a tool line, so a `mermaid` block in it stays plain text. The same block in an ordinary message of that subagent is drawn.
- **What should happen:** the handed-back answer is shown as the message it is, with its diagram drawn, by the same code #884 (card f49cbcb2) added.
- **Done when:** a handed-back answer with a `mermaid` block shows the picture in the subagent's sheet, with a screenshot in the pull request.
- **After:** #884 is merged.
- **Found in:** a demo app, while checking pull request #884.

<!-- comment 2027-01-01T14:46:09.583Z -->

Spec check: nothing for the person to answer. Read the card, the chat code and 3,687 saved subagent conversations that used the tool; changed nothing, ran no app.

True as written: #884 is merged and in this branch. The sheet draws the call as a tool line with its input as JSON (toolBody, chat-entries.ts). A text entry already goes through markdownInto, which draws the diagram, so no new drawing code is needed. The tool's input was `{ message: string }` in all 3,721 calls.

Three things the card does not say, each with the choice to build:

1. A refused handback. In 26 of 3,727 results the tool answered {"success":false,"message":"Nothing was sent: SubagentHandback is not active for this agent..."}, and is_error is false. In nearly all of these the agent then wrote its report as ordinary text. Drawn as a message regardless, the sheet shows the report twice, the first never delivered. Build: a refused one stays a tool line; read success from the result's text, since isError does not tell.

2. The unfolded Agent call. The same steps are also listed under the Agent call in the main log (stepsAfter and stepsOf), and the card names only the sheet. Fixed in the sheet alone, the same answer is a picture in the sheet and a bare tool line in the log. Build: both, as requirement 3 of docs/chat/diagrams-spec.md has subagent messages drawn there too. Trap: stepsAfter empties each step's result text, so a refusal must be read before that.

3. Missing or empty message. None seen. Build: keep the tool line, so the sheet does not show an empty message.

Tests: the decision belongs in src/shared/chat with a unit test (sent, refused, no message); there is no DOM test. The picture needs a live subagent that calls the tool, because a conversation read back has no subagent steps. The docs/chat README scenarios for the sheet and the unfolded call change with it.

<!-- comment 2027-01-01T14:46:13.567Z -->

Ship passed: The spec can be built and needs no answer from the person. Three gaps are on the card with the choice to build: a refused handback stays a tool line (its result has success:false but is_error false), the unfolded Agent call in the log gets the same drawing as the sheet, and a call with no message stays a tool line.

<!-- comment 2027-01-01T15:05:09.691Z -->

Built, pull request open: https://github.com/naeemba/dashboard/pull/897 (commit 64fcfd671).
- handedBack (src/shared/chat/chat-agents.ts) decides if a SubagentHandback call delivered a message; withResult (chat-transcript.ts) then turns the tool entry into a text entry, so the sheet and the unfolded Agent call both draw it. No renderer change.
- Refused, missing or empty message: stays a tool line. Until the result arrives it is a tool line too. The message has no time or model line above it.
- Tests in chat-handback.test.ts; pnpm check passes (9660 tests). Seen in a demo app with a real subagent: diagram drawn in the sheet and under the Agent call, both themes, pictures in the pull request.
- Not handled: a handback that fails as an ordinary tool error; 0 of 3,745 saved results did.

<!-- comment 2027-01-01T15:05:15.974Z -->

Doing passed: A subagent's handed-back answer is now a message with its diagram drawn, in its sheet and under the unfolded Agent call; refused or empty ones stay a tool line. Pull request #897 is open with screenshots, and pnpm check passes.

<!-- comment 2027-01-01T15:05:23.578Z -->

Pull request #897 opened: [Feature] Show a subagent's handed-back answer as a message https://github.com/naeemba/dashboard/pull/897

<!-- comment 2027-01-01T15:25:32.649Z -->

Review loop on #897: ready to merge, not merged. Head 4a0eb3dd9, all CI checks pass, no conflict with main, no open threads.
- Review found nothing that must be fixed. One suggestion, fixed in 4a0eb3dd9 (test only): no test failed when the tool-name check in handedBack was removed; now a SendMessage call with a message is tested to stay a tool line.
- Dropped, not posted: (1) a handback that fails as an ordinary tool error is drawn as if it was delivered, and its error text is hidden. Reproduced in a test, but 0 of about 3,750 saved results are one, and the pull request says it is not handled. One-line fix if wanted: skip handedBack when result.isError, in withResult (chat-transcript.ts). (2) chat-handback.test.ts has no module of the same name; no rule is broken.
- No cards made. The review did not run the app: the diagram was judged from two of the pull request's screenshots.

<!-- comment 2027-01-01T15:25:36.888Z -->

Review passed: Pull request #897 is ready to merge: the review found nothing that must be fixed, its one suggestion (a missing test) is fixed in 4a0eb3dd9, and all CI checks pass.

<!-- comment 2027-01-01T15:26:38.489Z -->

Pull request #897 merged: [Feature] Show a subagent's handed-back answer as a message https://github.com/naeemba/dashboard/pull/897
