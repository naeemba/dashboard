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

## features-decision-3: One map of switches in settings, and one in a project's entry

2026-12-25. Two places for a switch were weighed. A flag among each feature's own settings
(`browser.on`, as `appearance.v3` was) sits beside its siblings, but each feature then needs its own
reader, its own line in a project's entry and its own way to the window. One `features` map, the
same shape in settings.json and in a `projects.yaml` entry, is read once for all of them, so the
next feature is a name in `SWITCHED_FEATURES`, its default and its row. The map won.

A project's switch is in `~/.dashboard/projects.yaml` with the rest of what the person says about a
project, not in the project's committed `.dashboard`: whether you want a browser is yours, not
everyone's who clones it. It is written by hand, as `agents` is; the settings screen has the
person's switch alone, since none of its rows is a project's.

Each process holds the switches in memory and every door asks them, so no door reads a file. A
command reads both files as it starts. The app reads them on a change to either, and when a project
opens.

## features-decision-4: An optional feature is a switched one, its row's words in the list

2026-12-26. While features were wired up one at a time, `SWITCHED_FEATURES` named the ones a person
could turn off, and the settings screen held each row's words. With every optional feature wired, a
second list could only disagree with the first, so it is derived: `optional: true` is the switch,
and the type asks for the row's `label` and `about` beside it. A feature that cannot go cleanly yet
is not marked optional.

Those are words for the screen in a list that otherwise only points at rows. They are there because
what goes and what stays is a fact about the feature, and a new one gets its row without a second
file to remember.
