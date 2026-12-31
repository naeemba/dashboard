---
id: c3dcd4c0-39b3-40e6-9c84-c26294216d9f
title: "[Bug] The worker count is missing when main is an agent other than Claude Code"
column: Ship
order: 0
priority: medium
milestone: v3
parent: null
branch: bug-the-worker-count-is-missing-when-main-i
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-31T11:31:22.428Z
updatedAt: 2026-12-31T11:53:12.002Z
---

- What happens: the line at the foot of main has no worker count when main is an agent other than Claude Code. The Running row in the strip over main takes its count from there, so it does not show either. Example: with Gemini as main and three workers running, the person sees To check but never "3 running".
- What should happen: the same count at the foot and in the Running row whichever agent is main, from one shared source. v3 must work fully without Claude. The row's other rules from #878 stay: never shown alone, and Enter opens the workers popup.
- How to see it: choose another agent for main, start workers, and look at the foot of main. Reported by the builder of #878; not checked by hand in the app.
- Where: `src/renderer/agents/agent-view.ts`. Likely cause, from reading the code only: this view never calls `followWorkers` or `showWorkers` (`src/renderer/chat/chat-workers-view.ts`); only `src/renderer/chat/chat-view.ts` does. So the other agents' screen has no workers popup either, and Enter on the row needs one. Confirm the cause first.
- Docs: `docs/chat/README.md` in #878 says such a main has no Running row; change that too.
- Order: build after card a8722abf (#878) has merged, since it changes the same code.
- Found in: https://github.com/naeemba/dashboard/pull/878
