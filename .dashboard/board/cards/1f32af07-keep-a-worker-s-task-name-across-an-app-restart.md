---
id: 1f32af07-71e9-4cb4-91bb-43b75e78de67
title: Keep a worker's task name across an app restart
column: Backlog
order: 22
priority: low
parent: null
createdAt: 2026-12-22T10:35:26.934Z
updatedAt: 2026-12-22T10:35:26.934Z
---

After a restart, a resumed worker that has no card loses the name main gave it (its first prompt's words, e.g. '/pr-loop 697'); restore.ts says 'any other worker's name went with the last run'. The needs notice and the desktop banner then name it by the shell title. Persist the name with the pane's saved conversation (PaneConversation in claude-resume.ts) and pass it back to dispatch on resume. Follow-up of b2b21c25 (PR #699).
