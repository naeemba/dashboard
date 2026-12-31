---
id: aa3da877-e962-4057-8b6c-246f9d501883
title: "[Improve] The working spinner no longer makes the whole window redraw"
column: Ship
order: 0
priority: medium
milestone: v3
parent: null
branch: improve-the-working-spinner-no-longer-makes
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T15:08:31.925Z
updatedAt: 2026-12-31T15:43:45.620Z
---

- **Now:** with agents working, about half of all the frames the window drew had no other cause than a `chat-spinner` turning: about 150 style recalculations a second over all spinners. Measured on 2026-12-31 in an hour of normal work with 3 to 5 workers on 3.0.0-alpha.4.
- **Better:** a turning spinner on its own causes no style recalculation or frame on the window's main thread, or far fewer. It still looks like it is working, and stays still when the system asks for reduced motion.
- **If we leave it:** it costs battery and heat, more than speed.
- **Where:** `.chat-spinner` and `@keyframes chat-spin` in `src/renderer/chat/chat.css`, used in the live line, the working line and job cards.
- **Find first:** why the browser does this on the main thread was not found out. Do not guess.
- **Done when:** a before and after recording in a demo app (never the running app), with several panes working, shows the drop in frames caused only by the spinner, and the numbers are in the pull request.
