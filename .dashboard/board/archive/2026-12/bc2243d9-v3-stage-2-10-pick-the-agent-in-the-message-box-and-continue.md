---
id: bc2243d9-3020-4e81-af57-f9f687ec83aa
title: "v3 stage 2.10: pick the agent in the message box, and continue a chat on another agent"
column: Done
order: 802
priority: high
milestone: v3
parent: null
branch: v3-stage-2-10-pick-the-agent-in-the-message
pullRequest: 809
assignee: Naeem Baghi
agent: terminal 7
createdAt: 2026-12-25T09:37:49.750Z
updatedAt: 2026-12-26T12:40:01.935Z
finishedAt: 2026-12-26T12:40:00.241Z
---

The second half of 12673ece (stage 2.9). Start it once that is merged and a second agent's recipe is in the app: with only Claude's, nobody can see it.

Agreed with the person:
- The agent is picked in the message box, in today's model menu, with the models grouped by agent. With one agent the menu looks as today.
- Picking another agent's model asks "Continue on <agent> in a new chat?". The new chat gets a summary and the saved conversation; the old one stays as it was.
- Settings hold the agent each new chat starts with.

See Profiles and rules in docs/research/v3-plan-details.md. Test only with stand-in agents, and never copy a sign-in.

<!-- comment 2026-12-25T17:22:58.864Z -->

From #782: with no model named, OpenCode sends the project's text to a free model its makers host, even with the person's own key set. The app must never start it that way unasked: picking OpenCode has to end on a named model, and a start without one is refused with what to do. Holds for the first launch too.

<!-- comment 2026-12-25T21:47:01.975Z -->

OpenCode's recipe is in (#782), so there is a second agent. The welcome screen (99f36655) chooses an agent and a named model too: share its list of agents and models and what it says about where the code goes, rather than a second one.

<!-- comment 2026-12-26T00:32:37.186Z -->

Pull request #809 opened: Pick the agent in the message box, and continue a chat on another agent https://github.com/naeemba/dashboard/pull/809

<!-- comment 2026-12-26T00:33:22.667Z -->

Pull request #809 opened: Pick the agent in the message box, and continue a chat on another agent https://github.com/naeemba/dashboard/pull/809

<!-- comment 2026-12-26T12:38:50.933Z -->

Pull request #809: review loop converged, ready to merge. 3 rounds, 8 findings fixed, none rejected, no thread open. CI passed on the head commit and there is no conflict with the base.

<!-- comment 2026-12-26T12:40:00.163Z -->

Pull request #809 merged: Pick the agent in the message box, and continue a chat on another agent https://github.com/naeemba/dashboard/pull/809

<!-- comment 2026-12-26T12:40:01.610Z -->

Pull request #809 merged: Pick the agent in the message box, and continue a chat on another agent https://github.com/naeemba/dashboard/pull/809
