# Drawer: history

- 2026-11-01 #161 — Drawer of docs and sessions, its button beside the tabs (drawer-decision-1)
- 2026-11-01 #162 — The drawer pushes the page aside, docs as a tree, a doc read in a full-screen
  viewer (drawer-decision-2)
- 2026-11-01 #163 — The button is an icon on every page; on the manager page the drawer lists
  ~/.dashboard and ~/.claude, a folder read at a time (drawer-decision-3)
- 2026-11-01 #164 — The drawer stays open across a tab switch, one open state for the app
  (drawer-decision-4)
- 2026-11-05 #210 — YAML and JSON docs in the drawer, highlighted and foldable (drawer-decision-5)
- 2026-11-09 #284 — A session row resumes as the screen or terminal it last ran on, not always a
  terminal (workers-decision-8)
- 2026-11-29 — A refused doc read names the folders and kinds it checked, built from the roots
  and `DOC_KIND_NAMES` rather than a copy (errors-rule-1)
- 2026-12-19 — The drawer is a strip of tools, Sessions and an Explorer of every file git sees;
  the viewer opens any file (drawer-decision-6)
- 2026-12-19 — A file link naming a line opens the viewer on it, centred and lit a moment: it
  opened at the top, and the line a report pointed at had to be found by scrolling
- 2026-12-20 — Explorer reads a folder at a time and lists every file, the ignored dimmed; the
  viewer opens any file, the secrets rule gone: asked for, nvim already opened them
  (drawer-decision-7, drawer-decision-8)
- 2026-12-20 — The viewer wraps a long line and lays each out by its own first letter: a line wider
  than the viewer ran past its edge, and a Persian one had its start cut off on the right
- 2026-12-20 — The Explorer's filter searches every file quick open finds, never what git ignores,
  and Enter reveals a match in the tree: it found only files in folders already opened
  (drawer-decision-9)
- 2026-12-20 — A Files view of tabs replaces the viewer over a project's page, each project keeping
  its tabs and where each was scrolled through a restart: the pop-up had to be closed to leave the
  project, and the place found again on return (drawer-decision-10)
- 2026-12-20 — Explorer lists each folder's folders before its files, by name case ignored with
  numbers in natural order, as VS Code does: the files led and buried the folders under them
- 2026-12-21 — Explorer's icons show a folder closed or open and a file's type in its theme colour,
  as VS Code's do: every row had the same file or folder icon, and a file's kind had to be read
- 2026-12-21 — Explorer slants dot files apart from the dimmed ignored ones, and two settings with
  their keys hide either: node_modules and `.env` had no way out of sight
- 2026-12-21 — A PDF opens in its Files tab, or on the manager's page over it, in Chromium's viewer:
  the viewer read it as any other file and said only "This file is binary"
- 2026-12-21 — Each session in the Sessions list leads with a dot coloured by its state, the one
  `pane list` reads: which sessions were working, asking or done could not be told from the list
- 2026-12-22 — The drawer is resized by dragging its right edge or by Alt+= and Alt+-, between 240
  pixels and half the page, and its width is kept: it opened at one width that fitted neither long
  paths nor a small window (drawer-decision-12)
- 2026-12-22 — A gone session moves from Sessions into a Memory tool by Delete or its ×, keeping
  its last report's outcome and pull request, and resumes from there: the list only grew, and a
  worker's report was lost with its pane
- 2026-12-23 — The tool strip is a rail on every page, always there, Explorer on top, and a tool's
  icon or key shows or hides only its panel: the drawer took no room while closed, so its tools were
  out of sight until it opened
- 2026-12-25 — The session index is in the app's records, a row per project (records-decision-5)
- 2026-12-25 — A gear at the foot of the rail opens the settings screen, which only a key did
- 2026-12-25 — Explorer shows a branch's changes: any worktree, changed files marked, a diff in the
  Files view, comments on its lines sent to the branch's agent, VS Code; reading a worker's work
  meant leaving the app (drawer-decision-14)
- 2026-12-25 — The width's maths and its dragged edge moved to `edge-size.ts` and `resize-edge.ts`,
  for the terminal panel to share
- 2026-12-25 — A branch's diffs open in a panel right of the terminals, every file in one scroll
  under a list, split or in one column, instead of a Files tab: that tab covered the worker being
  read. Alt+V answers there and in the Files view too (drawer-decision-15, keys-decision-9)
- 2026-12-25 — A diff in the changes panel draws only the rows near the view: a comment on a 1.8 MB
  one took the window past 2.5 GB, now 207 MB (drawer-decision-17)
- 2026-12-25 — A comment is a chip on the message box of the branch's agent, or main's, and is
  written out in the message that goes; the agent is asked to answer each in order. They went out
  with S unseen, with no word of the person's own beside them (drawer-decision-16)
- 2026-12-26 — Explorer's button and its keys go with the Files feature, and a file link then opens
  over the page
- 2026-12-27 — Explorer, quick open and an Edit row open a file in VS Code when Settings says so,
  and the Edit row no longer names nvim (nvim-decision-3)
- 2026-12-29 — Main's button tops the rail with main's state dot, so a collapsed main is still seen
  working or waiting on you
- 2026-12-30 — A markdown file's front matter is a table of fields over a cleaner page, and a card's
  comment markers are small and grey: the fields ran together as one line of text
- 2027-01-01 — The v3 look: the panel is a card beside main's, its rows are the changes panel's, and
  the row chosen is grey, as in every other list
