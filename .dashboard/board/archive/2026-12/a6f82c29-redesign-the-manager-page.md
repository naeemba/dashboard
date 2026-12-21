---
id: a6f82c29-ea3f-4123-aa40-2c9e829f4d15
title: Redesign the manager page
column: Done
order: 590
priority: medium
parent: null
createdAt: 2026-12-21T11:41:49.660Z
updatedAt: 2026-12-21T15:24:02.150Z
finishedAt: 2026-12-21T15:24:02.150Z
---

The manager page (src/renderer/manager/manager-view.ts, manager-page.ts, section-strip.ts, src/shared/manager/; docs/manager/README.md) stacks: the market cards, an overview of figures, "Nothing needs you" / needs list, the projects list with every pane and worktree row, the activity list, and the build version; its other sections (command, log, queues, feedback, browser, notes) sit behind the section strip.

Asked for by the user 2026-12-21 as a redesign of the whole page; the specifics of what they want are NOT written yet: get them from the user before shipping and add them here.

Starting points to put to the user:
- What the page is for first: what needs me now (questions, stalled workers, PRs to land, budget), then each project's state at a glance (workers running/done, card counts by column, open PRs and CI).
- Projects as cards or a compact table rather than a long list of pane rows; a project's panes and worktrees on demand.
- Queues, jobs and budget as one live panel instead of separate sections.
- Keep keyboard first (conventions-rule-1), a mouse gesture making the board active first, help blurbs updated (keys-rule-2), decisions in modules with tests (workflow-rule-2), screenshots via scripts/performance/screenshot.mjs.

Docs: docs/manager/README.md.

<!-- comment 2026-12-21T13:08:25.628Z -->

## Manager page redesign — research and proposal (2026-12-21)

Research only: no code changed. Screenshots of today's page were taken from the demo build
(`scripts/performance/screenshot.mjs`, 1400×834 window, three demo projects).

### 1. What the page is today

**On screen, General section, top to bottom (1400×834):**

| Band | Height | What it shows | Keys |
|---|---|---|---|
| Market cards | ~190 px (23 % of the window) | date + Persian date + weather; BTC, USDT in toman, PAXG gold, each 24H/1W/1M/1Y | none reach them; refresh key, Tab+Enter on a card's arrow |
| Section strip | ~40 px | general, board, command, notes, log, queues, feedback, + terminals, browser | Alt+H / Alt+L walk the seven |
| Overview tiles | ~130 px | tokens last 5 h / this week (one bar a day) / all time, every open project; worktrees out, uncommitted, unreadable | none |
| Needs you | 1 row per need | asking, exited, stalled, Review with no review running, leftover dirty worktree; project, what, waiting | arrows, Enter goes, a character answers, remove key on leftover; next-need key from any page |
| Projects | 1 row per project | name, a pill per board column but Done, "nothing waiting" or what panes want, 5h/week/all-time tokens | arrows, Enter opens to panes + worktrees, close key |
| …opened project | 1 row per pane + 1 per worktree | pane: name, last line, status, age, tokens, memory (yellow near cap), 5-line tail when asking/dead; worktree: card/folder, branch, clean/dirty, size, started, pane | Enter goes, digit answers a Claude screen's question, remove key on worktree |
| Recent activity | right column | last changed cards on every board, column pill, age | not walked by the keys |
| Foot | 1 line | build version and commit | — |

With three demo projects, the Projects list starts 540 px down; with seven projects, one opened,
most of it is below the fold. The first thing the eye meets is the price of Bitcoin.

Other sections: **board** (every project's board stacked, cards movable), **command** (one command in
a free pane of each marked project), **notes**, **log** (app log, JSON popup), **queues** (queued pane
starts + machine jobs, D withdraws/cancels), **feedback** (friction log), plus the manager's own
**terminals** (`main-manager`) and **browser**.

Observed in the demo shot: in an opened project, a pane's "just now" sits under STATUS and its
memory figure under TOKENS — the header and row cells look out of step (not traced).

**What the app knows and the page does not show:**

- **Pull requests and CI per card.** The pull request sweep already reads `statusCheckRollup`,
  `reviewDecision`, `mergeable` (`src/main/board/pull-request-column.ts`) and turns them into
  `running | failed | approved | mergeable | merged` (`src/shared/board/pull-request-status.ts`). The
  board draws the glyph; the manager never adds it up. "acme-shop has 2 PRs, one red" is nowhere.
- **Budget.** `budget` knows the 7-day share used against the limit, and the pace
  (`src/main/command/budget-cli.ts`); the page shows raw token counts with no limit to read them by.
- **Usage limit.** A pane stopped on the account limit reads `usage limit until 4:40pm` and the queue
  holds every start (`src/main/workers/usage-limit.ts`) — the single biggest "is anything stuck" fact,
  shown only per pane.
- **The pane queue and jobs** — only in the queues section, so "3 starts held by the budget" is one
  section away from the page that should say it.
- **Workers by state** (working / paused / idle / done) per project — known to the workers popup, not
  counted here.
- **Failed jobs**, **worker reports**, **friction feedback** waiting, **update available**: each lives
  in its own section, popup or banner.
- **Time since you last looked.** The activity list has ages but nothing says "while you were away".

### 2. Patterns worth stealing

Each pattern names the page it came from (all read in the project browser) and what it buys here.

| Pattern | Source | What it does for this page |
|---|---|---|
| A dashboard answers one question, "general to specific", one row per service with drill-down | https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/best-practices/ | Order the page needs → stuck → per-project rows → spend; one row per project, Enter drills in |
| Show values as a % of capacity, not raw counts (same page) | Grafana, as above | Budget as "61 % of the week's limit", not "142.9M tokens" you have to compare in your head |
| Four golden signals: latency, traffic, errors, saturation; "what's broken, and why?" | https://sre.google/sre-book/monitoring-distributed-systems/ | Per project: time since last progress, workers active, red CI / failed jobs, budget and queue fullness. The row says what broke; the why is one level down |
| Acknowledge stops the escalation; it times out back to triggered | https://support.pagerduty.com/main/docs/incidents | Snooze a need; it comes back on its own if nothing changed |
| Snooze "until a time… or when there's new activity, whichever comes first"; one key per triage verb | https://linear.app/docs/triage | Snooze lifts when that worker or PR changes; fixed single keys on inbox rows |
| A `reason` label on every notification; group by repository | https://docs.github.com/en/subscriptions-and-notifications/get-started/configuring-notifications | Every inbox row says why it is there (asked, CI red, ready, stalled); grouping by project optional |
| Split inbox, mark done from the cursor down; a palette that teaches each key | https://blog.superhuman.com/keyboard-vs-mouse/ , https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/ | Clear several finished items at once; keys learnable in place |
| Mission control: watch sessions, steer mid-run, jump to the PR; drift signs (scope creep, circular behaviour); batch reviews by kind | https://github.blog/ai-and-ml/github-copilot/how-to-orchestrate-agents-using-mission-control/ | Each worker row jumps to its pane and its PR; later, flag a worker repeating one failing command |
| Merge when approved, checks green, comments resolved; archive finished workspaces "so your sidebar stays focused" | https://www.conductor.build/docs/concepts/workflow | A "ready to land" need from the PR glyphs the sweep already has; finished workers leave the list |
| Information radiator: anyone sees CI status "at a glance" | https://www.agilealliance.org/glossary/information-radiators/ | The status line and fleet table read right with no selection made |
| Status of recent runs, success rate, p50/p95 duration, credit usage | https://circleci.com/docs/insights/ | Later: per-project job pass rate and tokens beside job time in the spend view |
| `build.failing` fires before `build.finished` | https://buildkite.com/docs/pipelines/configure/notify | Mark a PR red on its first failed check, not when the run ends |
| choose-tree: every session/window/pane on one line, a jump key on the left, tag rows and run a command on each, `f` filter | https://man7.org/linux/man-pages/man1/tmux.1.html | Fleet rows nest panes; tag projects and run one command (today's Command section, folded in later) |
| `/` filter, `/!` exclude, `?` shows the keys | https://k9scli.io/topics/commands/ | Typing filters the fleet and inbox by project name |
| Exited sessions in their own EXITED section; re-run waits on Enter | https://zellij.dev/documentation/session-resurrection.html | Dead workers grouped, restarted only on an explicit Enter |
| `+` cycles a panel normal / half / full screen | https://github.com/jesseduffield/lazygit/blob/master/docs/keybindings/Keybindings_en.md | One key widens the preview to read a long question or log |
| Start typing to search; a dot marks a running app | https://help.gnome.org/users/gnome-help/stable/shell-introduction.html.en | A dot on a project tab with live workers; typing on the page filters |
| All windows in one layer, grouped by app | https://support.apple.com/guide/mac-help/view-open-windows-spaces-mission-control-mh35798/mac | A possible later view: live pane thumbnails grouped by project |

### 3. The jobs the page should do, ranked

1. **What needs me now** — a question to answer, a PR to land, red CI, a dead or stalled worker, a
   review not running. For the day: you glance once, answer three things without leaving the page,
   and every main goes back to work instead of idling on you.
2. **Is anything stuck** — the account limit, the budget holding the queue, a job queue backed up, a
   worker quiet for 40 minutes, a memory cap. For the day: a stopped fleet is noticed at 2pm, not at
   5pm when nothing has merged.
3. **Where is each project** — workers busy, cards in flight, PRs open and their state, last thing
   that happened. For the day: decide which project to give your next hour to without opening seven
   pages.
4. **What happened while I was away** — merged, failed, asked, finished. For the day: coming back from
   lunch takes ten seconds, not a tour.
5. **What did I spend** — this week against the limit, which project ate it. For the day: you know at
   Wednesday whether Friday's work fits.
6. **Ambient** — date, weather, prices, build. Useful, never in the way of 1–5.

### 4. Three layout concepts

All three keep: keyboard first (arrows walk rows, Enter does what a click does, a click selects
first — conventions-rule-1), answering a question from the row, the next-need key, the section strip
and its order.

#### Concept A — Inbox with preview (triage first)

```
 manager  acme-shop  weather-api  docs-site  crm  infra  blog  notes-app
 General  Board  Command  Notes  Log  Queues  Feedback  Terminals  Browser
 ▮▮▮▮▮▮▯▯▯▯ 61% of week · pace ok · 5h 12.4M · 2 jobs running · 3 starts held: budget   ⟳ v2.81
──────────────────────────────────────────────────┬──────────────────────────────────────────────
 INBOX  7                                          │ acme-shop · terminal-3 · asking 4m
▶ acme-shop    terminal-3 asks: run pnpm test?  4m │ Bash: pnpm test --filter cart
  crm          #212 checks failed             12m │ "Run the cart tests before pushing"
  infra        #88 ready to merge             20m │
  weather-api  terminal-2 stalled             41m │  1. Yes
  blog         "Dark mode" in Review, no review 1h │  2. Yes, and don't ask again for pnpm test
  notes-app    job failed: pnpm typecheck exit 2 1h│  3. No
  docs-site    worktree dirty, card Done        3h │
                                                   │ 1–3 answer · Enter go there · z snooze 1h
 FLEET                                             │
  acme-shop    ●●●○  2 PR ✓✗   Doing 2 Review 1  4m│
  crm          ●○    1 PR ✗    Doing 1          12m│
  infra        ○     1 PR ✓    Review 1         20m│
  weather-api  ●◌    —         Doing 1          41m│
  …3 more                                          │
──────────────────────────────────────────────────┴──────────────────────────────────────────────
 While you were away (since 13:05): 3 merged · 1 CI failed · 2 asked · 4 cards Done
```

- **Keys.** Up/Down walk Inbox then Fleet as one list (as today). Right/Left move between the list and
  the preview only when the preview has rows (a question's answers). Enter goes there; a digit answers;
  `z` snoozes the selected item until its state changes or an hour passes; the next-need key unchanged.
- **For the day.** Linear/Superhuman's loop: the oldest thing that blocks a worker is at the top with
  enough context on the right to decide without a page change. Seven projects' worth of asks clear in
  a minute.
- **Drops.** Market cards from the top (to the foot line, below), the four overview tiles (to the one
  status line), Recent activity column (to the away line and each project's last-event age), the
  expanded pane/worktree rows under projects (Enter on a fleet row opens that project's panes in the
  preview instead).

#### Concept B — Fleet table (a radiator, k9s/htop style)

```
 manager  acme-shop  weather-api  docs-site  crm  infra  blog  notes-app
 General  Board  Command  Notes  Log  Queues  Feedback  Terminals  Browser
 week 61% of limit ▮▮▮▮▮▮▯▯▯▯  5h 12.4M   queue: 3 held (budget)   jobs: 2 run · 1 failed
────────────────────────────────────────────────────────────────────────────────────────────────────
  PROJECT       NEEDS  WORKERS      TODO DOING REVIEW  PULL REQUESTS     5H TOK  LAST EVENT
▶ acme-shop      1 ?   ●●● ○         2    2     1      #41 ✓  #42 ✗       4.1M   asked 4m
  crm            1 ✗   ●  ○          5    1     1      #212 ✗             2.2M   CI failed 12m
  infra          1 ⇡   ○             0    0     1      #88 ⇡ ready        0.3M   approved 20m
  weather-api    1 ⏸   ●◌            1    1     0      —                  1.9M   quiet 41m
  blog           1 ◆   ○             3    0     1      #19 ⧗              0.8M   PR opened 1h
  notes-app      1 ✗   ○             4    0     0      —                  0.1M   typecheck failed 1h
  docs-site      —     —             1    0     0      —                  0.0M   card Done 3h
────────────────────────────────────────────────────────────────────────────────────────────────────
  acme-shop ▸ terminal-3 asks: Bash pnpm test --filter cart          1 yes · 2 always · 3 no
             terminal-1 working: writing cart-total.test.ts     2m    tokens 1.2M   mem 1.1 GB
             terminal-2 working: running pnpm lint              0m    tokens 0.9M   mem 0.8 GB
             worktree card/discount-codes  dirty  412 MB  started 10:14
```

- **Keys.** Up/Down walk projects; the strip under the table is the selected project's panes and
  worktrees, entered with Right (or Enter) and left with Left/Escape. A digit answers a question on the
  selected project's asking pane straight from the table row. `p` on a row jumps to its first red or
  ready PR's card. Enter on a project with nothing open goes to its page.
- **For the day.** Seven projects fit in seven lines; you read the fleet like a build radiator: a
  column of ✗ or ⏸ is visible from across the desk. Best for "where is each project".
- **Drops.** Market cards, overview tiles, Recent activity, the separate Needs-you band (it becomes
  the NEEDS column plus the detail strip), the worktree list under every project (detail only).
- **Weak spot.** Two needs in one project show as `2` and only one gets the detail; the oldest-first
  order across projects is lost unless the table sorts by NEEDS age.

#### Concept C — Day timeline (swimlanes, "what happened")

```
 week 61% ▮▮▮▮▮▮▯▯▯▯   now 14:32                          09:00   11:00   13:00   now
────────────────────────────────────────────────────────────────────────────────────────────────────
▶ acme-shop    term-1 ████████████░░░██████████▶  term-2 ░░░░███████████▶  ?term-3 ███▮4m
  crm          term-1 ██████████████████✗ #212 CI failed
  infra        term-1 ████████ ⇡ #88 approved, waiting on you since 14:12
  weather-api  term-2 ██████████████··········· quiet 41m
  blog         review ░░░░░░░░░░████  #19 checks running
  notes-app    job    ▪ typecheck ✗ 13:31
  docs-site    ─────────────── idle since 11:20
────────────────────────────────────────────────────────────────────────────────────────────────────
 ▶ acme-shop · term-3 · asking 4m: Bash pnpm test --filter cart        1 yes · 2 always · 3 no
```

- **Keys.** Up/Down walk lanes; Right/Left walk the events in a lane (each tick is a row-like stop),
  Enter goes to the pane, card, job or PR of the event. A digit answers the lane's current question.
- **For the day.** Answers "what happened while I was away" and "which worker has been idle since
  11" at a glance; spend shows as lane density.
- **Weak spot.** Needs a recorded history of pane states the app does not keep today (it keeps last
  output and hooks, not a timeline); most of its value is concept A's away line for a tenth of the
  work. Good as a later section, not as the landing page.

### 5. Recommendation: A's inbox on B's table

The landing section becomes **one status line, the Inbox, the Fleet table**, with a **preview
column** on the right for the selected row. Inbox answers job 1, the status line job 2 and 5, the
fleet table job 3, the away line job 4. Concept B's table replaces today's pill list because seven
one-line rows beat seven expandable trees; concept A's inbox keeps oldest-first order across
projects, which a per-project NEEDS column loses. C is parked.

Market cards and the build version move to **one ambient foot line**
(`Mon 21 Dec · ۳۰ آذر · −3°–8° Tehran · BTC 45,087 −3.5% · USDT 289,501 · Gold 3,616 · v2.81.0 5779680`),
the refresh key still reading them. That frees ~320 px, which is the whole Inbox at seven projects.

**Cards, one at a time, smallest first:**

1. Move the four market cards into one ambient line at the page's foot beside the build version, the
   refresh key unchanged.
2. Replace the four overview tiles with one status line: the week's share of the `budget` limit as a
   bar with its pace, the 5-hour figure, worktrees out/dirty.
3. Put "usage limit until 4:40pm" and "N starts held: budget / cap" on that status line, from the
   usage-limit state and the pane queue the queues section already reads.
4. Add pull request needs to Needs you: checks failed, and ready to merge while landing is off — from
   the statuses the pull request sweep already holds, no new `gh` calls.
5. Add a failed job (last hour) and a pane near its memory cap to Needs you.
6. Turn each project's row into a fleet row: workers by state (working/paused/asking/idle), Todo,
   Doing, Review counts, its PRs with their glyphs, 5-hour tokens, the age and kind of its last event.
7. Show the selected row's detail in a right-hand preview (a question with numbered answers, a card's
   flight line, a job's log tail, a PR's failed checks) instead of the tail block under the row;
   Recent activity's column goes.
8. Open a project's panes and worktrees in that preview on Enter instead of under its row.
9. Add `z` to snooze a need until its state changes or an hour passes, kept per need key.
10. Add the "while you were away" line: merged, CI failed, asked, Done since the page was last on
    screen for more than five minutes.
11. Fold the queues section's running and held rows into the status line's own expandable row, and
    decide then whether the Queues section is still needed for history.

Each card owes its help blurb (keys-rule-2), docs/manager/README.md, a decision module with a test
(workflow-rule-2) and screenshots from the demo script.

### 6. What I would remove

- **Market cards at the top** — moved, not deleted (card 1). They are the user's own ask; ask before
  dropping any of them.
- **All-time tokens tile and the week-by-day bars** — trivia on a triage page; the usage feature keeps
  them for the project pages or a usage view.
- **Recent activity column** — not walkable by keys, overlaps the away line and the fleet's last-event
  column.
- **Worktrees listed under every project** — the worktree dialog and the preview hold them.
- **Possibly the Queues section** (card 11) — only once the status line shows what is held and why.

### 7. Risks

- **Alarm fatigue.** Four new need kinds on seven projects can make the inbox 20 rows long; a PR ready
  to merge that you deliberately leave for tomorrow nags all day. Snooze (card 9) is the answer, so it
  should not ship last if cards 4–5 make the inbox noisy.
- **Muscle memory.** The arrows today walk needs then projects then opened panes; a preview column adds
  a Right/Left that was never there. Keep Up/Down meaning exactly what it means now.
- **Losing the ambient numbers.** Prices in one grey foot line are easy to miss; if the user reads
  them every morning, the foot line must keep 24H change visible, or keep a markets section.
- **Stale signals shown as truth.** `budget` readings go stale after 30 min with no session on screen;
  PR statuses lag the sweep. The status line must say "reading 40m old" the way `budget` does, or a
  green bar hides a stopped fleet.
- **Seven projects at 834 px.** Inbox (7) + fleet (7) + status + foot is ~22 rows — fits; a bad day
  with 15 needs pushes the fleet below the fold. The inbox should cap at ~8 rows with "+7 more".
- **The away line needs a "last seen" mark** the app does not keep; get it wrong and it reports
  things you already saw.
- **No DOM tests** — layout, focus and the preview are checked by hand; every rule (ranking, snooze,
  fleet counts, away digest) must sit in a shared module with a test.

### Questions for the user before shipping

- Market cards: foot line, a section of their own, or as they are?
- Should a PR ready to merge be a need at all when you land by hand on purpose?
- Is 5-hour or weekly spend the figure you steer by?

<!-- comment 2026-12-21T15:23:53.512Z -->

Closed 2026-12-21 at the user's word. Carded and shipped from this research: 83d2cc4f (column bug), 0ffab4b5 (markets foot line), 5fb1fd43 (status line), 5f9a45e1 (failed checks need), ed52798b (z snooze), fd39d82b (fleet rows). Not carded, left in the proposal above for later: 3 (usage-limit hold and starts held on the status line), 5 (failed job and memory-cap needs), 7 (right-hand preview), 8 (panes in the preview), 10 (while-you-were-away line), 11 (fold queues into the status line).
