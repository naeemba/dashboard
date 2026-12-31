# Projects: history

One line per merged change: date and why.

- 2026-11-01 #156 — projects.yaml, its reader and `dashboard project find` and `list`
- 2026-11-01 #157 — `dashboard project init`, a first projects.yaml from the open and recent
  projects
- 2026-11-06 #223 — `dashboard project add`, `set` and `remove`, and the app lists every project it
  opens
- 2026-11-07 #229 — `project open` starts the project's main and answers once SendMessage can reach
  it
- 2026-11-09 #247 — the close key sends main each pane's index and name only; whole panes failed the
  IPC clone and no project closed
- 2026-11-16 #288 — `bumpVersion` on an entry says whether a card shipped there bumps the version,
  off by default (projects-decision-1)
- 2026-11-16 — `autoMerge` on an entry says whether a review merges there, over settings
  `review.autoMerge` (ship-decision-1)
- 2026-11-24 — `project set --base <branch>` sets the project's `<remote>/HEAD`, for a base that is
  none of the remote's HEAD, main or master
- 2026-11-30 — An `agents` entry: a project's own caps for its agents' scopes, over the settings
  (processes-decision-1)
- 2026-12-08 — A `worktreeSetup` entry: a project's own setup run in every worktree the app makes
  in place of the frozen install. pragma's main linked `node_modules` from the checkout instead,
  which failed the repository's husky hook, so 13 of 16 briefs said to commit with --no-verify
- 2026-12-15 — Project tabs reorder by dragging them, a line showing where they land: the move
  keys were the only way, and a mouse reaching for a tab expects to drag it
- 2026-12-19 — `project set --base <remote>/<branch>` also makes that remote the project's: one
  whose work lives on `gitlab` beside a dead `github-deprecated` could not pick it, so every ship
  fetched the dead remote and cut its worktree from a stale base
- 2026-12-21 — With no projects.yaml, `project open` and the other doors by name find an open
  or recent project by its folder's name: a new install refused every name until `project init`
- 2026-12-21 — A `worktrees` entry, set with `project set --worktrees`: where the app makes a
  project's worktrees, `.worktrees` inside it with its `.git/info/exclude` line, in place of the
  folder beside it; the ones made before stay and are still found
- 2026-12-22 — With no projects.yaml, a folder name two open or recent projects share is refused
  with their paths, and a project can be named by its path: `project open dashboard` opened one of
  two silently
- 2026-12-25 — `project list` asks the running app what is open, since no command can read the
  records the layout moved to (records-decision-7)
- 2026-12-25 — A project's `features` turns the browser on or off over the settings
  (features-decision-3)
- 2026-12-25 — `profiles` and `rules` in an entry, over settings.json's own (docs/agents)
- 2026-12-30 — projects.yaml is parsed again only when its text changed: finding a session's slot
  parsed it once per open project
- 2026-12-31 — `autoMerge` in `projects.yaml` does nothing (ship-decision-12)
