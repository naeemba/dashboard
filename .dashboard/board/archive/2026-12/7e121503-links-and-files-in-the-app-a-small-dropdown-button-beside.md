---
id: 7e121503-eccc-4049-9053-72c691c3223b
title: "Links and files in the app: a small dropdown button beside them, to open in the editor, the browser, or copy"
column: Done
order: 840
priority: medium
milestone: v3
parent: null
branch: links-and-files-in-the-app-a-small-dropdown
pullRequest: 860
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-28T15:33:11.249Z
updatedAt: 2026-12-30T15:18:56.591Z
finishedAt: 2026-12-30T15:18:56.591Z
---

Asked for by the person. Started on their word, 2026-12-30. Links and files shown in the app get a small dropdown button beside them, to choose where to open that one thing.

Where, in this card: links and file paths in a Claude screen. Other screens (Files, Explorer, quick open, diffs, cards, pages) come later, if the person wants them.

The choices:
- A web link: open in the project's browser, or copy the link.
- A file: open in the editor, or copy its path. An HTML file, an image or a PDF can also be opened in the project's browser.

It is a choice made for one link or file at a time. A plain click does what it does today, and the "Open files in" setting (editor.code, #818) stays as it is; the editor choice follows it.

Holds from the project's rules: every choice is reachable from the keyboard (conventions-rule-1), and a new key or screen change updates help.ts (keys-rule-2).

<!-- comment 2026-12-28T15:33:36.079Z -->

Not started on purpose: waits for the person's word.

<!-- comment 2026-12-30T14:12:03.715Z -->

The person gave the word on 2026-12-30: comment 1 no longer holds.

<!-- comment 2026-12-30T14:33:46.949Z -->

Built in pull request #860 (https://github.com/naeemba/dashboard/pull/860), commit 3449101e7. A small button beside each web and file link on a Claude screen opens a menu: the project's browser or copy for a web link; the editor or copy path for a file, plus the browser for HTML, images and PDFs. Alt+Shift+G opens it from the keyboard. The project's browser refused PDFs, so it now serves them and its tabs have the PDF viewer on; a PDF linked from a web page should then display instead of downloading.
Saw: pnpm check passes. By hand in a demo app: PDF and web link in the browser, copy path, a file in nvim, Escape.
Not tried by hand: VS Code, an agent's conversation sheet, Copy the link, an HTML file or image in the browser, a PDF linked from a web page.
Left out: links in the question box and /btw answers have no button; a link ending at a line's edge has its button on the next line.
Needs a human review. Not merged; CI not waited for. The installed app needs a rebuild and restart.

<!-- comment 2026-12-30T14:33:53.803Z -->

Ship passed: Links and files on a Claude screen have a menu button (Alt+Shift+G) to open in the editor or the project's browser, or copy. Pull request #860 is open, local checks pass, and it needs a human review.

<!-- comment 2026-12-30T14:34:52.754Z -->

Pull request #860 opened: [Feat] Add a menu beside links to choose where they open https://github.com/naeemba/dashboard/pull/860

<!-- comment 2026-12-30T15:13:29.391Z -->

Review of #860 converged, ready to merge: 2 rounds, 7 findings fixed, 1 rejected as older than this pull request (a plain click on a file in an agent's conversation opens it behind the sheet, #863). CI passes on dd9a7cce4. Changed in review: the menu leaves out a place that cannot open the file (the browser for a file on a joined host, the editor when there is none), a selected tool call's line now wraps to show whole, and the browser's PDF flag is gone, as PDFs show without it (corrects comment 3). Not tried by hand: the keyboard after a menu in an agent's conversation, and where the menu opens on a long path. The installed app needs a rebuild and restart after the merge.

<!-- comment 2026-12-30T15:18:56.591Z -->

Pull request #860 merged: [Feat] Add a menu beside links to choose where they open https://github.com/naeemba/dashboard/pull/860
