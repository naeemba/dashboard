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

Narrowed on 2026-12-22 by projects-decision-4: the first folder's name is refused when another
folder shares it.

## projects-decision-3: A project can keep its worktrees elsewhere, and the old ones are still found

The app makes worktrees in `<project>.worktrees/` beside the project, so the checkout needs nothing
excluded and nvim and ripgrep there never walk into them. A project's `worktrees` in
`projects.yaml` moves new ones, relative to the project or absolute (2026-12-21: smokey-shop's
owner wanted them in the repository, at `.worktrees/`). It lives in `projects.yaml`, beside
`worktreeSetup`, because that is the one file with an entry per project and the `board` command
reads it too. A folder inside the checkout gets its line in `.git/info/exclude`, found through
`git rev-parse --git-path` so a checkout with a `.git` file works, and never the tracked
`.gitignore`, which is the project's: without it the checkout's `git status` names the folder and a
ship's clean-checkout check refuses. Nothing is moved when the setting changes: a worktree is a
checkout with an agent in it. So every door that finds a worktree by its folder (the leftover
sweep, `isLinkedWorktree`, the token figures, `projectOfFolder`) asks `worktreeRoots`, the
setting's folder and the default beside it. Only those two: the file keeps no earlier settings, so
after a second change, or a clear, the worktrees in the folder named before are no longer found
(the leftover sweep leaves them, the `board` command in one reads as the project's own) and are the
user's to remove. Refusing the change while that folder holds worktrees would put git in the
`project set` path for a rare case. The project's own folder, one above it and one inside
`.git` are refused: the first two make every worktree of the repository under them the leftover
sweep's, the last is git's. A global default in settings was left out: the `board` command, which
asks `isLinkedWorktree`, reads only `projects.yaml`. (2026-12-21)

## projects-decision-4: With no file, a folder name two projects share is refused

With `~/a/dashboard` and `~/b/dashboard` both open or recent and no file, `project open dashboard`
opened `~/a/dashboard`, the one `init` would call `dashboard`, without saying another was there
(2026-12-22, left open by the review of the projects-decision-2 change). Such a name is now refused
with every path that has it: the asker may well have meant the second, and a guess opens the wrong
checkout. `dashboard-2` still names the second, as projects-decision-2 promises, unless a third
folder is itself called `dashboard-2`: any word that is one folder's name and another's folder name
is refused the same way. To name the first,
the word may be the folder's path (absolute or from `~`), found only among the open and recent
folders; with a file there is no ambiguity to settle, since readProjects refuses two projects
sharing a name or aka, so the file's lookup stays names and akas only. (2026-12-22)
