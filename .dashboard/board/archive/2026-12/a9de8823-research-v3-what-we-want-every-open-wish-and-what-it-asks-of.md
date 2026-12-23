---
id: a9de8823-0184-4cc4-a3dd-bddee706119c
title: "Research (v3): what we want, every open wish and what it asks of the architecture"
column: Done
order: 751
priority: high
milestone: v3/alpha
parent: null
branch: research-v3-what-we-want-every-open-wish-an
pullRequest: 746
assignee: Naeem Baghi
agent: terminal 5
createdAt: 2026-12-23T20:11:01.639Z
updatedAt: 2026-12-23T20:51:11.036Z
finishedAt: 2026-12-23T20:51:11.036Z
---

Research only, no code changes. The owner is rethinking the architecture for v3 and first wants everything we want to add in one place. The companion card lists what the app does today.

Deliver `docs/research/v3-what-we-want.md`:

1. **Every open wish, once**, grouped by theme, one table row each: what it is in plain words, where it came from (card id, issue, pull request, doc), whether the owner asked for it or an agent proposed it, whether it is already in `v3/alpha`, and an empty "v3 / later / no" column for the owner to fill in. Merge duplicates and keep every source.
2. **Where to look, all of it:** every card not in Done or Cancelled, and the comments on them; cards cancelled as "later"; open GitHub issues and pull requests, #628 (agent runtimes) above all; `docs/research/`; the "not done", "later" and "follow-up" notes in the feature docs and decisions; the app's feedback list (`dashboard feedback list`).
3. **The large ones in more depth**, half a page each: other agents behind one interface (bae98679, #628), a workflow per board column (ec2a39a0), feature toggles (4b19fc41), the new look (a8c7f3db and the "v3 look" cards), and any other of that size you find. For each: what it asks of the architecture, what it conflicts with today, what it depends on, and what is still undecided.
4. **Questions for the owner:** wishes that contradict each other or a recorded decision, and gaps where the direction is unclear. Put the few that shape the architecture first.

Do not invent wishes. An idea of your own goes in a separate short list at the end, marked as yours. Write it for someone reading it top to bottom to make decisions.

<!-- comment 2026-12-23T20:25:13.555Z -->

Pull request #746 opened: docs: every open wish for v3, and what it asks of the architecture https://github.com/naeemba/dashboard/pull/746

<!-- comment 2026-12-23T20:50:00.749Z -->

Review loop on #746 converged, ready to merge: 2 rounds, 11 findings fixed, 0 rejected, nothing open. Afterwards main was merged in to resolve a one-line conflict in docs/research/README.md (both v3 rows kept). CI passed on the head commit.

<!-- comment 2026-12-23T20:51:10.892Z -->

Pull request #746 merged: docs: every open wish for v3, and what it asks of the architecture https://github.com/naeemba/dashboard/pull/746
