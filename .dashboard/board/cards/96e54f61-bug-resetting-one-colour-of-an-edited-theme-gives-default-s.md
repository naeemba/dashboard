---
id: 96e54f61-27f3-4c58-92e4-136f82a78f2e
title: "[Bug] Resetting one colour of an edited theme gives Default's colour, not that theme's"
column: Ship
order: 0
priority: high
parent: null
branch: bug-resetting-one-colour-of-an-edited-theme
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2027-01-01T11:10:09.001Z
updatedAt: 2027-01-01T13:17:33.802Z
---

- What happens: with Near Black, the shipped theme, change red to #123456. All 22 colour rows then show a default beside them, though one was changed. Press r on red and it becomes #cc6666 (Default's red), and the theme stays Custom.
- What should happen: only red is marked as changed, and r gives back Near Black's #eb5757, so the theme is Near Black again. Today the way back is the Theme row.
- How to see it: on a fresh install, Settings, Appearance, change red to #123456, then press r on it. Any other built-in theme but Default (Catppuccin Mocha, say) does the same after one colour is edited, and did before #889. #889 makes Near Black the shipped theme, so everyone who never picked a theme now gets it.
- Watch for: using the shipped theme's colours in both places is not enough. Someone whose own map was laid over Default would then get Near Black's colour on a reset. The map does not say which theme it started from.
- Where: `resetRow` in `src/renderer/settings/settings-rows.ts` and `shippedValues` in `src/renderer/settings/settings-sections.ts`, both read `THEME`
- Found in: the review of https://github.com/naeemba/dashboard/pull/889 (card d9a14654)
