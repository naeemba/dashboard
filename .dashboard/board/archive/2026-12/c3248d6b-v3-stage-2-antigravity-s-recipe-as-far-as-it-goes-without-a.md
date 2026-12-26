---
id: c3248d6b-5c65-48f6-95e6-e25b7b560eac
title: "v3 stage 2: Antigravity's recipe, as far as it goes without a sign-in"
column: Done
order: 807
priority: high
milestone: v3
parent: null
branch: v3-stage-2-antigravity-s-recipe-as-far-as-i
pullRequest: 793
assignee: Naeem Baghi
agent: terminal 4
createdAt: 2026-12-25T21:16:15.522Z
updatedAt: 2026-12-26T15:55:03.609Z
finishedAt: 2026-12-26T15:48:06.504Z
---

Antigravity (agy acp, ACP version 1) as the third agent. agy 1.6.4 is installed on this machine (/usr/bin/agy), and nobody can sign in here: Google does not offer it to the account's location. Do not look for a way around that. Someone else, who is signed in on their own machine, tries it with the first alpha.

So, unlike agents-decision-3, part of this recipe is written from Google's documentation. Write that down as a decision, and mark in the recipe and docs which facts came from a run and which from a page:
- From a run, in a throwaway home and in the sandbox: it starts and greets, what it says it can do, how it says nobody is signed in, the files and folders it makes and reads (home and project), what it needs to write, that it ends cleanly, its memory.
- From https://antigravity.google/docs (pages end in .md): sign-in with its own 'agy login', its flags (--process-per-session), its settings, rules, hooks, plugins, skills and MCP files, all closed as the other recipes close theirs; its own sandbox and its modes ('default', never 'auto'); a message during a turn.
- It keeps its sign-in in the system keyring where there is one: find out whether the sandbox lets it reach that, and what a signed-in person would meet. If this cannot be known without a sign-in, say so.

In the app it carries 'not tried yet' wherever agents are listed, until a signed-in person has run it. An error it gives is shown in its own words, 'not available in your location' too, and is not taken for a missing sign-in.

Write a short list, in plain words, for the person who tries it: what to do in the alpha, in order, and what to send back when a step fails, with nothing private in it.

Only Google's own unmodified program is started, and its sign-in is never read, copied or sent (agents-rule-4). The scripted stand-in covers the rest.

Working rules: main is v3; do not touch 2.x. Pick where there is a sensible answer and list the picks. Docs in the same pull request. Test in a separate copy of the app with its own folders. One vitest run and one agy at a time; subagents run no tests. Clean up after.

<!-- comment 2026-12-25T22:11:30.562Z -->

Pull request #793 opened: Antigravity is the third agent, not tried yet https://github.com/naeemba/dashboard/pull/793

<!-- comment 2026-12-25T22:53:15.992Z -->

Review loop on #793: converged, ready to merge. 2 rounds, 9 findings fixed, 0 rejected, no thread open, CI green on 6f8f83eee. The loop changed one rule for every agent: 'Authentication required: <reason>' now counts as a missing sign-in, with the reason shown in brackets. If agy words its location refusal that way, the person is told to sign in, with the location reason beside it; how agy words it is not known without a signed-in person.

<!-- comment 2026-12-26T15:48:06.427Z -->

Pull request #793 merged: Antigravity is the third agent, not tried yet https://github.com/naeemba/dashboard/pull/793

<!-- comment 2026-12-26T15:55:03.214Z -->

Pull request #793 merged: Antigravity is the third agent, not tried yet https://github.com/naeemba/dashboard/pull/793
