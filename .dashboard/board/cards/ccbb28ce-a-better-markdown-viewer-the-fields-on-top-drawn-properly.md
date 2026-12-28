---
id: ccbb28ce-bbbf-4963-b372-d6725e87faf7
title: "A better Markdown viewer: the fields on top drawn properly, and a cleaner page"
column: Backlog
order: 105
priority: medium
milestone: v3
parent: null
createdAt: 2026-12-28T15:56:08.645Z
updatedAt: 2026-12-28T15:56:08.645Z
---

Asked for by the person, 2026-12-28: a better viewer for .md files, clean and improved, with Obsidian as the example (fields on top, the text below). Not to be started until they say so.

What is wrong today: the viewer does not know front matter. A file that starts with fields between two --- lines, such as every board card in .dashboard/board/cards, is drawn as a line and then one big heading with all the fields run together ('title: Fix the login status: Backlog tags: [a, b]'). docOverlay in src/renderer/drawer/doc-viewer.ts hands the whole file to renderMarkdown.

What to build:
- The fields on top drawn as a clean table: name on the left, value on the right, lists as tags. The yaml package is already in the app. Fields that do not parse are shown as written, never hidden.
- A cleaner page for the text: line width, spacing, headings, lists, tables, code. Show the person a picture of the look before building it.

Not in this card: editing in the viewer, as Obsidian does. The person has not said whether they want it. It would need an editor package and safe saving when an agent changes the same file.

Looked at: the only way found to use Obsidian itself is a link that opens its own window (https://obsidian.md/help/uri), and the file must be in a vault it already knows. That could be a choice in card 7e121503's dropdown. Free editors that work like it, for later: Atomic Editor (React), Silkdown and PurrMD (CodeMirror 6), Milkdown. Field support was not confirmed for any of them.
