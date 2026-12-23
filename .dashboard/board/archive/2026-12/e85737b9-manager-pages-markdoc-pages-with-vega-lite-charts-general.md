---
id: e85737b9-cdf9-414f-a007-cddfcab5eeaf
title: "Manager pages: Markdoc pages with Vega-Lite charts, General the first, built by the manager's agent"
column: Done
order: 742
priority: high
parent: null
branch: manager-pages-markdoc-pages-with-vega-lite
pullRequest: 738
assignee: Naeem Baghi
agent: terminal 3
createdAt: 2026-12-23T10:25:29.932Z
updatedAt: 2026-12-23T14:57:13.942Z
finishedAt: 2026-12-23T14:56:45.226Z
---

Agreed with the user 2026-12-23; the format came from research card 79ad12b7 (read its comment #1: the recommendation, the tag list, the example page). The user: "yes markdoc and vega-lite, go for both".

What to build:
- Pages are Markdoc files in ~/.dashboard/pages/*.md (the user's config; they sync it in their dotfiles). Each page is a tab in the manager. General is the first page; the current General section's content goes away in its favour. No page is forced: a fresh install gets a short General page saying how to ask the manager's agent to build one.
- Rendering: @markdoc/markdoc (validate against our schema, render to HTML, no React) in the renderer. Charts: a ```vega-lite fence rendered with vega-embed through vega-interpreter (ast: true), so no eval and no code from a page.
- Tags, each with the Markdoc mechanism the research names: GFM task lists `- [ ]`/`- [x]` (a custom item node; a tick rewrites that character in the file); `{% ask="..." %}` on a task item (on tick, the question goes to the manager's terminal agent; fall back to a `{% check ask= %}` tag if annotations on plain list items do not work); `{% live source="milestone|usage|workers|prs|jobs" %}` filled by the app on each draw, with `$` variables for progress; `{% progress %}`, `{% stat %}`, `{% reminder date= ask= %}` (a banner from that date, its button messages the agent), `{% button ask= | open="project:|page:|https://" %}`, `{% callout type= %}`.
- Actions (ask, reminder, button ask) send text to the manager's terminal agent.
- The agent's side: a validate door (`dashboard page check <file>` or the like, printing Markdoc's errors with line numbers) and docs/a skill telling the manager's agent the format, the tags and where pages live, so it can build one and fix its errors.
- A page file changed on disk re-renders (the agent writes it, the tab updates).

Out of scope here: the manager's tab order and the More view (its own card, after this one). Keyboard first (conventions-rule-1): tabs and actionable rows reachable by keys; help.ts updated.

Screenshots of a page covering every tag, from scripts/performance/screenshot.mjs, in the PR.

<!-- comment 2026-12-23T11:04:42.679Z -->

Pull request #738 opened: Manager pages: Markdoc pages with Vega-Lite charts, General first https://github.com/naeemba/dashboard/pull/738

<!-- comment 2026-12-23T12:04:43.384Z -->

PR #738: converged, ready to merge. Loop ended floor-addressed after 4 rounds: 32 findings fixed, 0 rejected, nothing open. CI passed on head d383d8b3c, no conflict with main. For the user to decide before merging: the card says the old General section's content goes away, but the PR keeps it as a second tab named Overview (manager-decision-10), because the next-thing key and answering, closing and worktree-removal from a row depend on it. The PR leaves its fate to card 4a0750a8. The review loop did not change that.

<!-- comment 2026-12-23T14:56:45.085Z -->

Pull request #738 merged: Manager pages: Markdoc pages with Vega-Lite charts, General first https://github.com/naeemba/dashboard/pull/738

<!-- comment 2026-12-23T14:57:13.863Z -->

Pull request #738 merged: Manager pages: Markdoc pages with Vega-Lite charts, General first https://github.com/naeemba/dashboard/pull/738
