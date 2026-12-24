# Features: decisions

Settled questions. Read the entry before re-litigating it.

## features-decision-1: The list points at the rows, and the rows do not name their feature

2026-12-25. Two shapes were weighed. A `feature` field on every row (each action, view, noun and
tool) makes a missing owner a type error, but spreads a feature over a dozen files, and turning
one off means knowing them all. A list whose entries point at the rows shows a feature whole, and
a test holds what the type would have. The list won.

A door asks about the row it has in hand (`isViewOn(mode, project)`), never about a feature by
name. So moving a row to another feature is one edit in the list, and no door holds a check of its
own.

The list is code in the app, not a plug-in system: nobody asked for one
(`docs/research/v3-plan-details.md`, part 6).

## features-decision-2: Who owns what was not obvious

2026-12-25. Picked, each a line to move if it proves wrong:

- `pr` and `docs` go with projects, `mcp` with agents, `app` and `--version` with settings: none
  has a feature of its own in the plan's list.
- `feedback` goes with errors, which cannot be turned off, so an agent can always say what got in
  its way. The manager's screens that show it and the log go with the manager.
- `review` goes with workers: it is what a shipped card's agent does next.
- The drawer goes with projects, and its Explorer with files.
- A core feature's timers are not in the list: they always run.
