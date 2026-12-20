---
id: 6e0e1fa2-bca5-4dac-91b0-4feed94f2c9c
title: A settings screen, with the keyboard shortcuts in it
column: Done
order: 22
priority: medium
parent: null
finishedAt: 2026-12-20T12:55:19.979Z
---

Every key, the theme, the font and the shell live in ~/.config/dashboard/settings.json, and Ctrl+, edits them from the keyboard. One table in actions.ts names every action once; the handler, the help dialog and the settings screen all read it, so a shortcut is no longer written out in three places. A binding is a string like Ctrl+Shift+K and matches the physical key, so Option+H is Option+H whatever character the keyboard reported. Delete the file and everything is back to how it shipped.
