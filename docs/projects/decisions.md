# Projects: decisions

Settled questions. Read the entry before re-litigating it.

## projects-decision-1: Whether a card bumps the version is the project's, off by default

A shipped card bumps its project's version only when that project's `projects.yaml` entry says
`bumpVersion: true`. Off by default because a project can refuse the bump outright: this one's CI
fails a pull request that moves `package.json`'s version (workflow-rule-3), and every card shipped
here while `/work-card` bumped by default failed CI on it. It lives in `projects.yaml` because that
is the one file with an entry per project; a missing file, one that does not read, or a project it
does not list all read as off, so a broken file never adds a change CI refuses. (2026-11-16)

## projects-decision-2: With no file, a project is named by init's name for its folder

`project open` and every other door that finds a project by name read `projects.yaml`, and with no
file they refused, though `project list` showed the open projects (2026-12-21: a main asking
`project open dashboard` on a new install fell back to messaging by socket). The file stays the
one place a project gets an aka, a site or a deploy, and `init` still writes it; until it does,
the open projects, then the recent ones, are named the way `init` would write them (the folder's
name, `-2` after a second one), so a name found before `init` names the same project after it.
Recent ones count as well as open ones because `open` is how a closed project comes back. Only an
exact name counts, as with the file: a guess opens the wrong checkout. (2026-12-21)
