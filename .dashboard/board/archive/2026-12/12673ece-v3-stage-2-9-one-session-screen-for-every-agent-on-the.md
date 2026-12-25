---
id: 12673ece-feae-46d4-8716-a69b9830ecec
title: "v3 stage 2.9: one session screen for every agent, on the shared message format"
column: Done
order: 773
priority: high
milestone: v3
parent: null
branch: v3-stage-2-9-one-session-screen-for-every-a
pullRequest: 774
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-25T09:32:45.810Z
updatedAt: 2026-12-25T11:39:11.239Z
finishedAt: 2026-12-25T11:39:11.239Z
---

Goal: chat with any agent started through the new runner. The biggest piece left before the first alpha.

Read first: docs/agents/README.md, and parts 3, 8 and What an agent can do in docs/research/v3-plan-details.md.

Agreed with the person:
- Same layout and keys as today's chat. The new look comes last, in stage 7.
- What an agent does not offer is hidden, button and key, and the help lists what the current agent does not offer. The usage meter too: hidden, where the plan says "not reported".
- The agent is picked in the message box, in today's model menu, with the models grouped by agent. Picking another agent's model asks "Continue on <agent> in a new chat?". The new chat gets a summary and the saved conversation; the old one stays. Settings hold the agent each new chat starts with. With one agent the menu looks as today.
- A message sent during a turn waits for its end when the agent cannot take it; "send now" stops the turn first.

Also: the screen reads abilities, never an agent's name. Today's Claude screen stays beside it until stage 3. Help and docs in the same change, with screenshots. The worker says first if this should be more than one pull request.

Working rules: main is v3 now; do not touch the 2.x branch. Pick where there is a sensible answer and list the picks in the pull request; stop only if the card turns out wrong. Docs in the same pull request. Test only in throwaway repositories and a separate copy of the app with its own folders, never the person's records, and never copy their sign-in. One vitest run at a time, subagents run no tests. The disk has under 5 GB free: clean up.

<!-- comment 2026-12-25T09:37:34.846Z -->

This should be two pull requests.

1. This branch: the session screen itself. "New Agent" opens a chat with an agent from the runner in a pane beside today's Claude screen: the conversation, questions and forms, the agent's own model and effort, a message held during a turn with "send now", what the agent does not offer hidden and listed in the help, the context meter hidden when it reports nothing, and resume after a restart. Docs, help and screenshots with it.
2. Follow-up card: choosing between agents. The models grouped by agent, "Continue on <agent> in a new chat?" with the summary and the saved conversation, and the setting for the agent each new chat starts with.

Why there: the app has one recipe, Claude's, so nobody can see part 2 until a second one lands (Antigravity). Part 1 is enough to chat with any agent the runner starts. I am going on with part 1; say so if you want it cut another way.

<!-- comment 2026-12-25T09:37:57.921Z -->

Split agreed: this card is the session screen itself; choosing between agents is its own card, v3 stage 2.10.

<!-- comment 2026-12-25T10:34:09.018Z -->

Pull request #774 opened: One session screen for any agent of the runner's, in a worker pane https://github.com/naeemba/dashboard/pull/774

<!-- comment 2026-12-25T10:37:33.269Z -->

For #774 before it lands: four screenshot links in the description point to a literal URL/ and do not open, and the test numbers there are from before the last merge (now 7989 passing).

<!-- comment 2026-12-25T11:29:31.713Z -->

Review loop on #774 done: 3 rounds, 19 findings fixed, 0 rejected, no threads open, design and scope unchanged. The project's own CI and README checks pass on d6fdfa941. CodeQL's two Analyze jobs are red with a 404 from GitHub's API; main and #775 fail the same way, so it is not this branch. Ready to merge once you accept the red CodeQL, or rerun it when GitHub answers again.

<!-- comment 2026-12-25T11:39:10.751Z -->

Pull request #774 merged: One session screen for any agent of the runner's, in a worker pane https://github.com/naeemba/dashboard/pull/774
