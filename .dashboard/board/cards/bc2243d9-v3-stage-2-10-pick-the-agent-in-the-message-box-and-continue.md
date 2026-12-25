---
id: bc2243d9-3020-4e81-af57-f9f687ec83aa
title: "v3 stage 2.10: pick the agent in the message box, and continue a chat on another agent"
column: Backlog
order: 54
priority: high
milestone: v3
parent: null
createdAt: 2026-12-25T09:37:49.750Z
updatedAt: 2026-12-25T09:37:49.751Z
---

The second half of 12673ece (stage 2.9). Start it once that is merged and a second agent's recipe is in the app: with only Claude's, nobody can see it.

Agreed with the person:
- The agent is picked in the message box, in today's model menu, with the models grouped by agent. With one agent the menu looks as today.
- Picking another agent's model asks "Continue on <agent> in a new chat?". The new chat gets a summary and the saved conversation; the old one stays as it was.
- Settings hold the agent each new chat starts with.

See Profiles and rules in docs/research/v3-plan-details.md. Test only with stand-in agents, and never copy a sign-in.
