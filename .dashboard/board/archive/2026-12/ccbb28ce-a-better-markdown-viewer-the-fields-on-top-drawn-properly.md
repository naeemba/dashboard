---
id: ccbb28ce-bbbf-4963-b372-d6725e87faf7
title: "A better Markdown viewer: the fields on top drawn properly, and a cleaner page"
column: Done
order: 843
priority: medium
milestone: v3
parent: null
branch: a-better-markdown-viewer-the-fields-on-top
pullRequest: 865
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-28T15:56:08.645Z
updatedAt: 2026-12-30T15:46:53.040Z
finishedAt: 2026-12-30T15:46:53.040Z
---

Asked for by the person: a better viewer for .md files, clean and improved, with Obsidian as the example (fields on top, the text below). Started on their word, 2026-12-30. Viewing only: no editing in the viewer.

What is wrong today: the viewer does not know front matter. A file that starts with fields between two --- lines, such as every board card in .dashboard/board/cards, is drawn as a line and then one big heading with all the fields run together ("title: Fix the login status: Backlog tags: [a, b]"). docOverlay in src/renderer/drawer/doc-viewer.ts hands the whole file to renderMarkdown.

First, before building: make one picture of the look, light and dark, from a real card file and a real docs page of this repository. Then ask the person whether it is right, with the question command, and put the full path of the picture in the question. Build only after their answer.

What to build:
- The fields on top drawn as a clean table: name on the left, value on the right, lists as tags. The yaml package is already in the app. Fields that do not parse are shown as written, never hidden.
- A cleaner page for the text: line width, spacing, headings, lists, tables, code.

Not in this card: editing in the viewer; opening the file elsewhere, which is card 7e121503.

<!-- comment 2026-12-30T14:13:40.866Z -->

Made the picture of the look, nothing built yet: /tmp/markdown-viewer-look/look.png (dark left, light right). It draws card a2b55e13, a small made-up file with tags (no card has a list field), and docs/app/windows-setup.md. Its CSS is /tmp/markdown-viewer-look/viewer.css, drawn from the v3 tokens. Waiting for the person's answer before building.

<!-- comment 2026-12-30T15:15:31.788Z -->

Built the approved look in https://github.com/naeemba/dashboard/pull/865 (commit 74217f1b2). front-matter.ts draws the fields on top as a table, lists as tags, and shows fields that do not parse as written. doc-viewer.css is the cleaner page. chat-markdown.ts marks a card's comment lines, and the viewer draws them small and grey. Drawer docs updated. pnpm check passes (9765 tests). Seen in the demo app in the v3 look, dark and light, and in today's look; pictures are in the pull request. In a Files tab the page takes the theme's own background; over the page the dialog keeps its own. Not reviewed yet, and CI was not waited for. pr-severity says a human should review it, because it writes fields from any file as HTML (escaped). The installed app needs a rebuild and restart to show it.

<!-- comment 2026-12-30T15:15:36.598Z -->

Ship passed: The Markdown viewer draws the fields on top as a table over a cleaner page, with small grey comment markers, in pull request #865. pnpm check passes and the demo app shows the approved look; review and CI are still to come.

<!-- comment 2026-12-30T15:15:53.196Z -->

Pull request #865 opened: [Feature] Show a markdown file's fields as a table on a cleaner page https://github.com/naeemba/dashboard/pull/865

<!-- comment 2026-12-30T15:46:14.676Z -->

Review loop on #865 converged, ready to merge: 2 rounds, 9 findings fixed, 0 rejected, nothing open. CI passed on the head commit. The approved look is kept; prose between two --- lines is no longer taken as fields, and nested values are shown as typed. The last commit (b6a7f130b, tag wrapping) got the loop's final check, not a full re-review. The loop's result reports no look at the fixed page in the app.

<!-- comment 2026-12-30T15:46:53.040Z -->

Pull request #865 merged: [Feature] Show a markdown file's fields as a table on a cleaner page https://github.com/naeemba/dashboard/pull/865
