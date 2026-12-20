---
id: 404a4698-02e7-4a21-8bab-34be92d2d627
title: browser read warns when the page text is suspiciously short, pointing at --scroll
column: Done
order: 478
priority: low
parent: null
branch: browser-read-warns-when-the-page-text-is-su
pullRequest: 565
createdAt: 2026-12-06T11:24:38.284Z
updatedAt: 2026-12-06T13:46:35.942Z
finishedAt: 2026-12-06T13:46:35.942Z
---

Follow-up to #553, which made read's scroll opt-in (--scroll) because scrolling every read loaded ~20 screens of endless feeds, marked items seen and added ~4s. The card's other half was not built: when read's text is short for the page (e.g. under a few hundred tokens while the page's scroll height is several screens, or the main landmark is mostly empty), print a one-line note after the token estimate: 'short for this page: content may load on scroll, try --scroll'. Started from a LinkedIn profile read of ~299 tokens that missed the Projects section. Decision module with a test; update the dashboard-browser skill line on read.

<!-- comment 2026-12-06T13:35:37.968Z -->

Pull request #565 opened: browser read: note a short read of a tall page and point at --scroll https://github.com/naeemba/dashboard/pull/565

<!-- comment 2026-12-06T13:45:11.765Z -->

Review loop converged in 1 round, ready to merge. Round 1 found one nit: a test now covers a page exactly 3 screens tall (fb2e7012). Nothing rejected, nothing open, no conflicts. CI is green on the head commit.

<!-- comment 2026-12-06T13:46:35.907Z -->

Pull request #565 merged: browser read: note a short read of a tall page and point at --scroll https://github.com/naeemba/dashboard/pull/565
