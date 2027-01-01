---
id: ebcfb6dd-bf04-4a88-8757-88f164f40e28
title: Links in an agent's sheet are the browser's dark blue
column: Done
order: 875
priority: medium
parent: null
branch: links-in-an-agent-s-sheet-are-the-browser-s
pullRequest: 898
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-26T23:41:22.802Z
updatedAt: 2027-01-01T15:13:38.103Z
finishedAt: 2027-01-01T15:12:58.936Z
---

Open an agent from the task strip on the Claude screen: a file or pane link in the prompt it was given, in a tool's output or in a notice is rgb(0, 0, 238), close to unreadable on a dark page, in both looks. The link colour in src/renderer/chat/chat.css names .chat a, .chat-btw-answer a and .chat-text a, and the sheet hangs off the body, outside .chat. Name .chat-agent-dialog a there and in the hover rule.

Issue: https://github.com/naeemba/dashboard/issues/822
Review: https://github.com/naeemba/dashboard/pull/820#discussion_r5063495413

<!-- comment 2027-01-01T14:48:24.539Z -->

Checked in the code on 2027-01-01: still there in the new look. chat.css gives the link colour to .chat a, .chat-btw-answer a and .chat-text a, not to .chat-agent-dialog a, and chat-v3.css takes the underline off links in that sheet too, so they are harder still to spot. There is one look now: 'in both looks' on the card no longer holds.

<!-- comment 2027-01-01T14:49:23.062Z -->

Spec checked against the code on this branch (read only, the app was not run, nothing changed). No problems that block building.
- Confirmed: src/renderer/chat/chat.css:255-265 colours .chat a, .chat-btw-answer a and .chat-text a only, and openOverlay appends the sheet to document.body, so links there outside .chat-text get no colour. chat-v3.css:177 already names .chat-agent-dialog and takes their underline off.
- The fix as written is enough: add .chat-agent-dialog a to the colour rule and .chat-agent-dialog a:hover to the hover rule. It does not override chat-v3.css:181, which is more specific and keeps a link in a tool call's line the line's own colour.
- The workflow and task output sheets use the same class (viewerOverlay('chat-agent', ...)), so they get the colour too.
- 'In both looks' no longer holds: there is one look, so one check.
- The comment above the rule (chat.css:248-254) says only /btw's sheet is named on its own; it has to name the agent's sheet too.
- No DOM tests here, so a test cannot prove the colour: check by hand or with scripts/performance/screenshot.mjs.

<!-- comment 2027-01-01T14:49:31.547Z -->

Ship passed: The spec matches the code and can be built as written: add .chat-agent-dialog a to the link colour and hover rules in chat.css, and update the comment above them. Nothing needs an answer from the person; 'in both looks' is out of date, there is one look.

<!-- comment 2027-01-01T15:05:32.612Z -->

Built in c3e07694c, pull request https://github.com/naeemba/dashboard/pull/898.
- src/renderer/chat/chat.css: .chat-agent-dialog a is in the link colour rule and the hover rule, and the comment above names the sheet. Task output and workflow sheets share the class, so they get it too.
- New scripts/agent-sheet-links.test.mjs reads the stylesheet: failed before the fix, passes now.
- pnpm check passes in full (9658 tests, typecheck, lint, readme).
- Seen in the demo app: file links in a tool's command and output were dark blue before and are the theme's blue now, in the default theme and Catppuccin Mocha; pictures are in the pull request. Not looked at by eye: the hover colour (test only), links in the agent's prompt and in a notice.
- The installed app needs a rebuild and restart to show it.

<!-- comment 2027-01-01T15:05:36.920Z -->

Doing passed: Links in an agent's sheet now take the theme's blue, and its bright blue on hover: .chat-agent-dialog a is named in both rules of chat.css. pnpm check passes, and pull request #898 is open with before and after pictures.

<!-- comment 2027-01-01T15:05:45.855Z -->

Pull request #898 opened: [Fix] Show links in an agent's sheet in the theme's blue https://github.com/naeemba/dashboard/pull/898

<!-- comment 2027-01-01T15:12:28.013Z -->

Reviewed pull request #898 at c3e07694c: ready to merge. No review comments were posted and no code changed.
- The two selectors cover the agent, task output and workflow sheets, and do not override the quieter link colour in a tool call's line (chat-v3.css:181).
- Turned down: adding 'an agent's sheet' to the examples in docs/chat/README.md:226. The sentence says 'wherever it sits', so it is already true.
- All 7 checks pass on GitHub, no conflict with main, marked ready.
- Still not seen by eye: the hover colour, and links in the agent's prompt or in a notice. The selectors cover them.
- The installed app needs a rebuild and restart to show it.

<!-- comment 2027-01-01T15:12:31.929Z -->

Review passed: Pull request #898 is ready to merge: the review found nothing to fix, all 7 checks pass and it has no conflict with main. The hover colour and links in the agent's prompt or a notice were not looked at by eye.

<!-- comment 2027-01-01T15:13:38.103Z -->

Pull request #898 merged: [Fix] Show links in an agent's sheet in the theme's blue https://github.com/naeemba/dashboard/pull/898
