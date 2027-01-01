# Settings: history

One line per merged change: date and why.

- 2026-09-07 #11 — Settings: one file, one table, one screen
- 2026-09-09 #26 — The file keeps what you chose, not what was shipped (errors-decision-1)
- 2026-11-16 — The Merge row, `review.autoMerge`, off by default (ship-decision-1)
- 2026-11-16 — The Budget row, `budget.weeklyCap`; the app takes a change to the file while it runs
  (command-decision-6)
- 2026-11-24 — The Budget rows: the limit (cap, pace or none), the weekly cap and the daily pace
  (command-decision-10)
- 2026-11-26 — `workers.cap`, the pane pool's cap on main's workers, default 4
- 2026-11-26 — `opacity`, a see-through window behind solid text, read at launch
- 2026-11-27 — `workers.totalCap`, default 8, beside `workers.cap`, now the cap per project
- 2026-11-27 — `browser.proxy`, the hosts the project browser sends through a proxy
- 2026-11-27 — `workers.stallMinutes`, how long a silent worker waits before it is called stalled,
  default 20
- 2026-11-29 — Every write of settings.json replaces it whole, so a crash or a full disk mid-save
  no longer leaves a file the next launch reads as the defaults
- 2026-11-29 — What a typed box means, empty or refused, decided in `settings-rows.ts` under a
  test, not in the view that cannot be tested
- 2026-11-29 — settings.json and the packaged `.env` share one `configFolder`, and every
  XDG config path in main reads one `configHome`, so moving the folder can no longer leave the
  `.env` and its API keys behind
- 2026-11-30 — A `jobs` section and three Jobs rows: the job queue's slots and the load and memory
  a further job waits for (jobs-decision-2)
- 2026-11-30 — An `agents` section and three Agents rows: each agent's memory and task caps on
  Linux, and off Linux a heading saying the job queue is the only limit (processes-decision-1, 9)
- 2026-11-30 — `workers.languageServers`, off, and its Workers toggle row: whether a worker starts
  Claude Code's language servers (workers-decision-17)
- 2026-12-03 — Text and surfaces are mixed from the theme's background and foreground, so a theme
  whose black is lighter than its background (Catppuccin Mocha) keeps its bars, dialogs and titles
  readable; a contrast test holds them to WCAG AA under dark, light and low-contrast themes
- 2026-12-07 — `workers.everyModel`, set by `dashboard workers --every-model`, the one model every
  session a main starts and its subagents run on (workers-decision-22)
- 2026-12-07 — `main.idleCompactionTokens`, the context over which an idle main is compacted by the
  app, 150000 by default and 0 for never (chat-decision-18)
- 2026-12-08 — a hand-written `"model": "none"` under `workers` reads as no model, as it does for
  `workers.everyModel`, where it was passed to every worker as `--model none`
- 2026-12-14 — a `zoom` line, the whole window's zoom the zoom keys step, so the next launch
  opens at the level you left (keys-decision-5)
- 2026-12-20 — a save main makes on its own (a `--remote` join's host) tells the window, whose next
  save wrote its stale copy whole and put back the host joined before
- 2026-12-21 — `explorer.showIgnored` and `explorer.showHidden`, both on, and their Explorer toggle
  rows: whether the drawer's Explorer lists what git ignores and dot files
- 2026-12-23 — built-in themes and a Theme row that lists them, each tried on the whole app as the
  highlight lands on it; the file keeps the theme's name, and a colour map of its own shows as
  Custom
- 2026-12-23 — `appearance.v3`, off as shipped, draws the app in the new look as its screens move,
  and Near Black joins the themes as that look's own
- 2026-12-23 — `updates.preReleases`, off, and its Update channel row: whether an update check
  offers alphas and betas too (updates-decision-3)
- 2026-12-24 — The settings screen has sections with a side list, dividers and a search over every
  row, in place of one list of nearly 300; each row shows its default when changed, with a reset per
  row and per section (settings-decision-1, 2, 3)
- 2026-12-25 — The Features section, with a Browser row that turns the browser off
- 2026-12-25 — `profiles` and `rules`, which agent does what, kept as written (docs/agents)
- 2026-12-25 — A row's box shows Save and Cancel with their keys, and Escape now cancels: nothing on
  screen said how a typed value was kept (settings-decision-4)
- 2026-12-25 — The Font row lists the installed monospace fonts, each tried live, and the budget's
  Limit row lists its values, where Font was a bare box and Limit turned over unseen
- 2026-12-26 — A row for every optional feature under Features, made from the list, where only
  the browser had one (features-decision-4)
- 2026-12-26 — A First steps row opens the welcome screen again, and a new user starts on the dark
  or the light theme their computer is on
- 2026-12-26 — The Agent row under New chats: the agent and the model a new chat starts with, which
  took the welcome screen or a profile written by hand before
- 2026-12-27 — An Open files in row, nvim or VS Code, under Explorer (nvim-decision-3)
- 2026-12-27 — The screen and its lists drawn in the v3 look while `appearance.v3` is on: on and off
  were words, and no value looked like something to press
- 2026-12-27 — A settings.json that does not read stops the launch with its line and mistake, and no
  save writes over it: one comma too many had the whole file replaced by a new host token
  (settings-decision-5)
- 2026-12-27 — `settings.schema.json` beside the file, so an editor marks a mistake as it is typed
  (settings-decision-6)
- 2026-12-31 — The Review section is gone, and a file that has `review` opens (ship-decision-12)
- 2026-12-31 — The New look row is gone, a file that has `appearance` still opens, and the app ships
  with Near Black (conventions-decision-3)
- 2027-01-01 — `messages.exchangeLimit`, default 10, how many messages two sessions send each other
  (messages-decision-4)
