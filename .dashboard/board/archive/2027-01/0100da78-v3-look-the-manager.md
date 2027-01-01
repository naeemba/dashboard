---
id: 0100da78-d85e-47cc-9246-f9a42fe85397
title: "v3 look: the manager"
column: Done
order: 877
priority: medium
milestone: v3
parent: null
branch: v3-look-the-manager
pullRequest: 896
assignee: Naeem Baghi
agent: terminal 2
createdAt: 2026-12-23T20:07:32.861Z
updatedAt: 2027-01-01T15:39:46.667Z
finishedAt: 2027-01-01T15:39:46.667Z
---

Move these screens onto the base parts and tokens from a8c7f3db (#744), behind `appearance.v3`. With the setting off they look exactly as today.

## Screens

- Overview: needs-you list, projects, cards, preview
- Log, queues and feedback
- Pages, with their charts
- Markets, the foot line and usage

## Follow

- The approved mockup and Linear measurements: https://github.com/naeemba/dashboard/tree/screenshots/base-parts-mockup
- Behaviour and keys stay as they are; this card changes the look only.
- Before and after screenshots in the PR, dark and light, from `scripts/performance/screenshot.mjs`.

<!-- comment 2026-12-31T15:22:43.154Z -->

Decided by the person on 2026-12-31: the new look is always on, with no setting, and the old look is dropped (card d9a14654). The parts of this card about `appearance.v3` and about the switch being off no longer hold: build only the new look, with no old drawing beside it and no check that the old one is unchanged. Start this card after d9a14654 is merged.

<!-- comment 2027-01-01T14:25:28.060Z -->

Spec check. I read the card, a8c7f3db, d9a14654 and the three look cards already done (8ca3c296, c165cec3, 949dc491), the mockup's manager picture with its measurements, and the manager's, pages' and markets' code, styles and docs. No files changed, nothing run in the app. Nothing stops the build. #889, #890 and #893 are on this branch, so the order is met. "Behind appearance.v3" and "With the setting off" are void (comment 1).

**The mockup shows less than the manager says today.** On 8ca3c296 the person kept what the app shows over what the mockup left out, so the same is taken here. The person can overrule points 1 to 7 in the pull request.

1. Not in the mockup, and all of it stays: the worker glyphs, the five hours' tokens, the last event's words, the pull request glyphs (by shape), what holds the fleet, the expandable queue row, the snoozed count, the away line, the page names and "More · Queues" in the strip; in the foot the Persian date, rain, units, the expanded line, the `!` of a failed source and the version.
2. Project counts. The mockup has three circles (Todo, Doing, Review). The app counts by type, two figures (manager-decision-5, later than the mockup): keep two, each a columnGlyph and its number, the words as the tooltip.
3. Week bar. The mockup's bar is grey. Grey already means "the reading is old" here, so a grey healthy bar would look like a stale one. Keep green, red, grey and blue as docs/manager/README.md has them.
4. Needs you. Take the mockup's 44px rows and its group heading with a count; the column names go. A need about a card gets its priority and column glyph; one about a pane or a job has no card, so it gets an icon instead. Keep red for died and failed, yellow for the rest: the mockup shows neither case failing.
5. Preview. A panel down the right side, full height, scrolling in itself, and under the lists on a narrow window as now. For a card it shows the mockup's rows: column, priority, person, project, pull request with its glyph, and also the branch and the failed checks. They are for reading only: pressable fieldRows would add Tab stops and change what Right walks into. Everything else it shows today (a pane's last lines, numbered answers, a project's terminals and worktrees, a job's log, the key hint) stays.
6. Frame. The mockup puts one panel round the whole page, older than main and the workers being cards of their own. On the Terminal tab that would be cards inside a panel. So the strip and the foot sit on the frame's ground on every tab, and each view is a rounded panel between them; the strip must not jump between tabs.
7. Foot line: grey text and icons, bright values. The sign says up or down, as in the mockup; only the `!` and its reason stay red.

**What the card's list means**

8. "Cards" is the stack of boards, which #893 already moved. Only its place in the frame (point 6) is left. The card does not name the section strip or the More list, but no other card has them, and 8ca3c296 left the strip to this one: both belong here. "Usage" is the token figures (usage.css) and the week's meter on the status bar (usage-bar.css); there is no usage screen. The manager's browser tab is f45ec24a, the red dot on a plain notice f1e95c29: leave both.

**Easy to break**

9. Stale glyphs. refreshRows rewrites only a need's age, and queueRefresh compares keys alone, so a card's priority or column changed while you watch would keep its old glyph. preview-view.ts redraws only when its own key (heading, lines, items) changes, so new card rows have to be in that key too.
10. Shared classes: .queues-row, -body, -first and -meta are also the More list, .queues-log is also a job's log opened from a chat, .manager-list is also the preview's and the away events', and .manager-chip shares a rule with .feedback-filter. The log's rows, the strip and .view-manager's base are in index.css, not manager.css. index.css has about 500 of its 600 code lines: move the manager's rules out of it rather than add there.
11. These must still be told apart: the selected row, the same row while the keyboard is in the preview (.preview-focused), and the open away part. In Feedback, a filter that is on, and an agent's entry against the app's own.
12. Colours: add the manager's views, strip and foot to the list at the top of frame-v3.css, not a new copy (e94b1867). Charts take var(--text) and var(--line) as they are painted, so they follow. A colour the page's own chart names stays as written. Set the chart's font to Inter in page-chart.ts; Vega's default is not the app's.
13. See-through window: the views keep --layer-background, and the strip and foot paint no ground there, or the desktop stops showing through.
14. A filter in Feedback is pressed by a click and its key, and the page's buttons are walked by the arrows, not Tab. Use the parts' drawing and keep those ways in. The Log's filter box must keep the keyboard.

**Also part of the change**

15. Docs: the "Moved so far" list in docs/conventions/README.md, what docs/manager/README.md says of the pills and the preview, both histories, docs/friction/README.md if its colours change, and a manager decision for points 2, 3 and 5. The manager's help blurb only if it describes what changed.
16. Screenshots: the demo has no workers, away line, queue, failed pull request, failed job or feedback, so those would go unseen. Stage what can be staged in stage-screenshots.sh, take the before pictures with the same demo from a build made before the first edit, and use --theme dark-and-light. Shoot the overview with a card and with a project selected, a narrow width, the log, queues, feedback, More, a page with its chart, and the foot expanded. Name in the pull request what was not seen. Prices and weather are live, so they differ between before and after.

<!-- comment 2027-01-01T14:25:32.007Z -->

Ship passed: The spec is ready to build from the card plus its spec check comment; nothing needs the person first. What the manager shows today stays where the older mockup leaves it out, the week bar keeps its colours, the strip and foot sit on the frame with each view a panel, and the section strip and More list are part of this card.

<!-- comment 2027-01-01T14:58:24.746Z -->

Built, commit da57df0bf, pull request #896 into main (open, no conflicts).

**Done:** the section strip, overview, log, queues, feedback, pages and charts, More, foot line and token figures are drawn with the base parts and tokens, following points 1 to 16 of the spec check. Keys and behaviour are unchanged. The manager's rules left index.css for manager-page.css and log.css. New: need-glyphs.ts with a test, card rows in preview.ts, manager-decision-12. The choices the person can overrule are listed in the pull request, with one to notice: market changes lose their green and red, the sign says up or down.

**Checked:** the full `pnpm check` on the final commit passes: 9659 tests, 3 skipped, typecheck, lint and readme. In the demo app, changing a card's priority changes its glyph and the preview, and a see-through window paints no ground under the strip, the foot or the overview.

**Not seen with real data, worth a look in review:** workers, pull request status glyphs and the away line (styling checked only with markup put in by hand); failed checks in the preview (a test only). At 860px wide the foot's weather is cut away, where before it ran over the Bitcoin price.

**Pictures:** 16 states, before and after, dark and light, in the pull request, from the branch screenshots/v3-look-the-manager. In the narrow ones, before has a project selected and after has the card. They were taken with a temporary script on the demo tooling, not with screenshot.mjs itself.

The installed app needs a rebuild and restart to show this.

<!-- comment 2027-01-01T14:58:31.863Z -->

Doing passed: The manager's screens, strip and foot line are drawn in the v3 look in pull request #896, and the full pnpm check passes on the final commit. Workers, pull request glyphs and the away line were not seen with real data, so look at those in review.

<!-- comment 2027-01-01T14:58:39.819Z -->

Pull request #896 opened: [Feature] Draw the manager in the v3 look https://github.com/naeemba/dashboard/pull/896

<!-- comment 2027-01-01T15:37:47.045Z -->

Review loop on #896: ready to merge, waiting for the person. Head 4fdb54c7a, no conflicts, all CI checks pass, no open review threads.

**Fixed (1 must fix, 7 suggestions, none turned down):**
- Must fix: a project's card counts ran into its pull request numbers once it had a few dozen cards (11ca3be65). The workers column also stays wide enough for five workers on a narrow window.
- The foot line cut the temperature in half at about 1100px; the version now gives way first (57abe76b5).
- The preview hangs an agent's terminal off the person, as the card's window does (132ff80cd).
- Feedback's tags are base chips and its key hints have their v3 fill (2c51d045b).
- The views set the new text colour; usage.css is gone (b5755c58a).
- Two missing tests (38dda460c), three comments removed (fc01e30d8), a line in the markets history (4fdb54c7a).

**How sure:** workers, pull request glyphs, the away line and failed checks were drawn correctly in a demo app with made-up data, not with live GitHub or real agents. The running glyph on a project's row was not seen. The counts of 134 and 14 were put into the page by hand, and measured 14px clear after the fix.

**For the person:**
- Whether the look is right, and the choices listed in the pull request, such as market changes losing their green and red.
- Small leftovers, not blocking: a project with six workers shows five; on a very narrow window (about 900px) most of the weather is hidden.
- The pictures in the pull request are from before these fixes, so feedback's tags, the count spacing and the foot line differ a little. They came from a temporary script, not screenshot.mjs. Newer ones are in /tmp/fix896/after, not uploaded.

**Card made:** 882a401b, [Bug] The age at the end of a project's row in the manager is cut off (Backlog, low; there before this change).

The installed app needs a rebuild and restart to show this.

<!-- comment 2027-01-01T15:37:51.565Z -->

Review passed: Pull request #896 is ready to merge: the review's 1 must fix and 7 suggestions are fixed, and all checks pass on 4fdb54c7a. The person still decides whether the look is right, including market changes losing their green and red.

<!-- comment 2027-01-01T15:39:36.893Z -->

Pull request #896 merged: [Feature] Draw the manager in the v3 look https://github.com/naeemba/dashboard/pull/896
