---
id: 20dca045-6a45-43eb-998b-0bf43d783ef5
title: "A which-key overlay: press a key and see what it starts"
column: Done
order: 45
priority: medium
parent: null
branch: a-which-key-overlay-press-a-key-and-see-wha
pullRequest: 50
updatedAt: 2026-09-18T13:53:20.903Z
finishedAt: 2026-09-18T13:53:20.903Z
---

Like which-key for nvim. Press a key and the app shows every feature reachable from it, rather than having to open Ctrl+H and read the whole help dialog.

Shipped in PR #50. Hold Ctrl, Cmd or Alt with nothing else and a strip along the bottom names every key that modifier can still start on the screen you are on, each row saying what is left to press. Add a second modifier and the list narrows. It is not a dialog — it never takes the keyboard, so the key you press next still fires. Shift alone does not open it: a capital is typed with Shift. The rows come from the same builder the help dialog uses, so the two lists cannot drift; the 400ms wait is an animation delay rather than a timer.
