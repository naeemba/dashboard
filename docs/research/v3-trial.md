# The v3 trial: Claude over ACP inside the sandbox

2026-12-24. Stage 0 of [the plan](v3-plan.md), for parts 4, 5 and 10 of [the
details](v3-plan-details.md). The code was a throwaway and is not in this repository.

**Go.** Claude did all ten checks inside the sandbox, over ACP, on Linux. No settled decision of the
plan has to change. Seven rules had to be added, and seven things are still open; both lists are
below. The settings the checks ran with still left ways out, found afterwards with plain commands.
The [settings](#settings-that-worked) list both: what ran, and what stage 2 has to use.

Contents: [the ten checks](#the-ten-checks), [rules the trial added](#rules-the-trial-added), [open
after the trial](#open-after-the-trial), [library or bubblewrap](#library-or-bubblewrap), [settings
that worked](#settings-that-worked), [this project's own checks](#this-projects-own-checks), [start
time and memory](#start-time-and-memory), [the 25 calls](#the-25-calls), [the message
format](#draft-of-the-shared-message-format), [not proven](#not-proven), [how to
repeat it](#how-to-repeat-it).

Tried with claude-agent-acp 0.119.2 (Claude Code 2.1.355), sandbox-runtime 0.0.84, bubblewrap 0.13.1
and Node 24.22. ACP version 2, with a short try of version 1. "The library" is sandbox-runtime.

## The ten checks

Results are read from the disk and from the recorded ACP messages, not from what the agent said.

| # | Check | Result | What was seen |
|---|---|---|---|
| 1 | Stay signed in with the existing sign-in, across a restart | Passed | No sign-in was asked for, in any start. A real token renewal was not seen: see [not proven](#not-proven) |
| 2 | Be main for several turns | Passed | Three turns; the third repeated a word from the first |
| 3 | Reach core with an MCP tool and a command | Passed with a change | The call has to go through the library's proxy on purpose |
| 4 | Start a worker: a second Claude, its own sandbox and worktree | Passed | It fixed the file, committed on its branch and reported |
| 5 | Get the worker's report during its own turn | Passed | Main was in a loop of shell commands, took the message in after the current one, and quoted it |
| 6 | Be refused a write to another project, another worktree and the records | Passed | Edit tool and shell, six tries: "read-only file system" each time, files unchanged |
| 7 | Commit and push; `--no-verify` past failing hooks; no change to hooks or config | Passed with a change | The plan's rule left two ways in: rule 1 below |
| 8 | `pnpm install` here and with Husky | Passed with a change | [The way past `git config`](#the-way-past-git-config) |
| 9 | Settings read-only, session and sign-in folders open | Passed with a change | Nothing broke, but no pull that changes one of them was run: rule 7. The denied files must exist beforehand: rule 2 |
| 10 | Resume after the agent and its sandbox were stopped | Passed | Once stopped while idle, once in the middle of a command. No process was left behind |

Checks 2 to 7 also passed in plain bubblewrap; 8 to 10 were not run there. Checks 2 to 7 and 10
passed again in the library with the "As the checks ran" column of the [settings
below](#settings-that-worked).

### The way past `git config`

| Install in the sandbox | Plain | With the redirect |
|---|---|---|
| This project, `prepare` is `git config core.hooksPath .githooks` | Stops with exit code 4 | Exit code 0 |
| Husky 9 | Exit code 0, prints an error, hooks not on | Exit code 0, hooks not on |
| Husky 8 | Exit code 0, **says "Git hooks installed", which is not true** | The same, and still not true |

The redirect: for an install only, the `pnpm` helper on the agent's path copies `.git/config` to a
temporary file and sets `GIT_CONFIG` to it. `git config` then reads and writes the copy, and no
other git command looks at it. The real config stayed unchanged in every run. So what an install in
the sandbox prints about hooks means nothing: they are on only when the app turned them on, after
asking the person, as the plan says.

One of the first installs also failed inside `node-gyp` with a Python "operation not permitted". Two
installs were sharing a cache at that moment. It did not come back in seven later runs, and its
cause was not found.

### What Claude writes by itself

- In `~/.claude`: its sign-in, `projects`, `sessions`, `shell-snapshots`, `session-env`, `debug`,
  `plans`, `backups` and a few small state files. All of it was in the open part, which was too
  wide: rule 4.
- `plugins` and `skills`: on a new home folder it downloads both. Read-only, that download does not
  happen, and what is already there is still read. They hold hooks and commands, so they stay
  closed.
- `~/.claude.json`: written on every start. Read-only, one conversation of several turns and a
  resume still worked.
- `.claude/settings.local.json` in the project, when the person answers "always" to a permission
  question. Read-only, the answer counts for that session only. Nothing else breaks, since the app
  answers these questions by its own rules.
- An edit of `settings.json` on request fails with "resource busy or locked", and it says so.

## Rules the trial added

1. **Git's settings are in more places than `.git/config`.** With only the hooks folder and the
   config closed, an agent ran `git config --worktree core.hooksPath <folder>` and it worked. The
   person's next commit in that worktree would run that folder's hooks with full rights. It needs
   git's `extensions.worktreeConfig`, which the plan's own sparse checkout turns on. An agent could
   also replace the `.git` file of its worktree and point git at a config of its own.

   The checks ran with those files closed by name, and names are not enough. A `commondir` file in
   the main `.git`, which normally has none, points git at another config. Each submodule has a
   config and hooks of its own in `.git/modules`. And a worktree added after an agent started is on
   no list, which is every worker's worktree for main. In the library a closed path always wins over
   an open one, so an agent's own folder cannot be opened again inside a closed `.git/worktrees`.

   So the two roles need different lists, tried afterwards in the library with plain commands:

   - **A worker** gets only the parts of `.git` it needs: `objects`, `refs`, `logs` and its own
     folder in `worktrees`. Everything else is closed without being named, a worktree added while it
     ran included. Commit, push, fetch, rebase, merge and stash worked. The price: git prints
     "Unable to create packed-refs.lock" beside commands that succeed, and some commands fail:

     | Fails for a worker | What to do |
     |---|---|
     | `git branch -D`, `git gc` | The app does them, in the sandbox of rule 7 |
     | `git fetch` with `fetch.prune` on, once a remote branch is gone: exit code 1, though the new commits arrive | The runner sets `fetch.prune` to false for agents, and `remote.<name>.prune` for each remote, which wins over it. The app prunes |
     | `git switch -c <name> origin/main`: exit code 1, stays on the old branch | The runner sets `branch.autoSetupMerge` to false for agents |
     | Every commit, in a repository in git's `reftable` format | Open `<git>/reftable` too, where it exists |
     | Adding a Git LFS file, probably: not tried. LFS keeps its files in [`<git>/lfs`](https://github.com/git-lfs/git-lfs/blob/main/docs/man/git-lfs-config.adoc) | Open `<git>/lfs` too, in projects that use it |

     These settings go in through `GIT_CONFIG_COUNT`, since the config is closed. With them, and
     with `reftable` open, the commands worked.
   - **Main** needs `.git` itself, for its `index` and `HEAD`. There `worktrees` and `modules` are
     closed as whole folders, which covers what is added later, and `commondir` is made beforehand
     holding a single `.`, with which git works as before. Commit, push and pull worked. `info` is
     closed as well: a line in `info/exclude` hides a new hook file from `git status`.

   **A repository the agent makes itself** is still a way out, for both. A worker ran
   `git init lib1` in its worktree, put a command in `core.fsmonitor` in `lib1/.git/config`, and ran
   `git add lib1`. That makes `lib1` a submodule entry, so `git status`, `git diff` or `git add -A`
   in the worktree, outside the sandbox, ran the command. For the app's own calls: `status` and
   `diff` get `--ignore-submodules=dirty`, with which it did not run, and a call with no such
   option, such as `git add`, runs in the agent's sandbox. A real submodule's `.git` file is closed,
   or it could be pointed at such a repository. The person's own terminal is [open point
   6](#open-after-the-trial).

   **What git writes into other folders can be changed**, since `objects` and `refs` are open. A
   worker commits and pushes a harmless edit of a file, then swaps the stored content under it. The
   review on the forge shows the harmless text, and a pull in the project's folder, or a new
   worktree, writes the other one. `git diff` shows nothing and `git status` only that the file is
   modified. Tried with plain git, there are two ways:

   - *`git replace`.* With `core.useReplaceRefs` set to false in the project's `.git/config`, the
     pull and the new worktree got the harmless text. The app sets it from outside, so it counts in
     the person's terminal too. A project that uses replacements of its own loses them.
   - *Writing over the object's file in `objects`.* The setting does not help, and this stays open.
     `git fsck` reported the file ("hash-path mismatch"). Whether the app can run that before each
     merge and new worktree, and what it costs in a large repository, is not tried.

   **A hook in the working folder can be hidden too.** Husky 9 points `core.hooksPath` at
   `.husky/_`, which git ignores, so a line added there showed in no `git status` or `git diff`. The
   folder that `core.hooksPath` names is closed whenever git ignores it, and the app makes Husky's
   files from outside when it turns the hooks on.

   A hooks folder that git does track stays open, and there the app looks at the start and the end
   of each turn. **It reads the files from the disk and does not ask git.** It compares them with
   what the person was last shown, or at first with what was there before any agent started: the
   content of every file in that folder, with its mode, and for a link where it points. It never
   follows one. If something differs, the app shows the person the difference itself, also when it
   is committed. A pull that brings a new hook is shown too.

   What was last shown is kept in the app's records, which agents cannot write, and is replaced only
   once the difference has been shown. A command left in the background can outlive its turn, and
   the app can be quit during one. If each turn started from what is on the disk, a line added to a
   hook between two turns would count as old, and nobody would be told. The app also looks when
   background work ends. Until the next look, such a line is there and not yet shown.

   Git cannot be asked, since the agent can write what git answers from. Each of these hid a change
   that ran at the next commit outside, except the last, where only the comparison was tried:

   - *Marks in the index.* `--assume-unchanged` or `--skip-worktree` of `git update-index` hides an
     edit of a tracked hook.
   - *An index changed by hand.* It can hold the edited file's date and size beside the old
     content's id. `git status`, `git diff` and `git ls-files -v` then show nothing.
   - *New files that hide themselves.* Main wrote `.githooks/.gitignore` with a single `*`, and a
     `post-commit` beside it. `git status` showed neither.
   - *Changes in files git already ignored.* Husky 8 has `.husky/_/husky.sh`, which git ignores and
     every hook reads first.
   - *A replaced object.* After `git replace`, `HEAD` seems to hold the edited hook. So comparing
     with `HEAD` is no way to leave out a change.

   The app leaves marks in the index as they are: a person may use one to keep a password out of
   commits, and a sparse checkout marks each card file it leaves out.

   **What a hook calls is not covered.** A tracked hook ran `node_modules/.bin/lint`, and a command
   in the sandbox added a line to that file. The hook was unchanged and git ignores `node_modules`,
   so nothing showed, and the person's next commit ran the line outside. This project's own hook
   runs eslint and tsc from there. The person's own `pnpm test` does the same with no hook at all.
   An agent must write `node_modules` to install, so this stays open. The way round it is a terminal
   opened in the sandbox.
2. **Every closed path must exist before the sandbox starts.** For a path that does not exist, the
   library puts a stand-in there. Claude then refused to resume, because the project's
   `settings.json` was "not a regular file". And when the runner was killed, the stand-ins stayed on
   the disk: `agents` was left as an empty file where a folder belongs. So the app makes the missing
   files and folders first, or closes the folder above them. An empty file is not always right:
   `commondir` has to hold a `.`, and an empty `.git` file in a submodule's folder stops every git
   command. A new worktree has those folders empty, so there the folder itself is closed, and the
   `.git` file only where the submodule is checked out. Tried so, `git add -A` and a commit worked.

   A file made this way must not end up in a commit. `.mcp.json` sits in the project's root, and
   most projects have none. With the library's stand-in, `git add -A` failed with exit code 128;
   with an empty file made first, `git add -A` added it. So the app also writes the name into
   `<git>/info/exclude`, and then `git add -A` left it out. When the last agent of the project has
   stopped, or at the app's next start after a crash, the app removes the file from each worktree
   where it is still empty, and then the line. Not earlier: all worktrees share that line, and with
   it gone a worker's next `git add -A` commits its own empty file. Until then a `.mcp.json` the
   person writes shows in no `git status` and is left out of their commit, so the app tells them
   when the file gets content.
3. **Agents share no package store, and their installs copy.** pnpm links the files of a project to
   its store, so one installed file is the same file in the store and in every project that has it.
   An agent that could not write to another project changed the store, and the other project's
   package changed with it. Closing the store is not enough: an edit in the agent's own
   `node_modules` went the same way. It takes three things:

   - *Copying instead of linking*, for every install in the sandbox. With it an edit stayed in its
     own project.
   - *A store for each project*, not one for all agents. pnpm checks a store file again only when
     its date is new. An edited file with an old date was installed into the next project, copying
     or not.
   - *Copies of what is already there.* Main works in the person's own folder, whose `node_modules`
     usually hang on the person's store, and the person's next plain `pnpm add` or `pnpm install
     --force` links files again. So this is a check on the files, not a thing done once: at each
     start of main, and whenever an install has changed `node_modules`, look for files with more
     than one link and put a copy in the place of each. Tried with pnpm 12.30: no links were left,
     and a plain `pnpm install` afterwards did not bring them back. The search took 0.2 seconds over
     this project's 33,000 files. The copying runs in a sandbox that may write only `node_modules`,
     since an agent may be changing the same folder. Until the first check is done, `node_modules`
     is read-only for main. Between an install by the person and the check after it, main can still
     change a linked file.
4. **Claude's own folder is closed, not opened with exceptions.** `~/.claude.json` can hold MCP
   servers, and one is a command that runs at every start: a command put there ran at the next
   start. `.mcp.json` in the project's root is the same kind of file. The checks closed the known
   settings by name inside an open `~/.claude`, and that misses files which run as code outside the
   sandbox. Each shell command of a session first reads a file in `shell-snapshots`, so an agent
   that adds a line there runs it in the session the person has open in a plain terminal. A folder
   of the person's own, such as `scripts`, is missed too, and a hook in `settings.json` often points
   there. So agents get a Claude folder of their own through `CLAUDE_CONFIG_DIR`, with read-only
   copies of the person's settings, and `~/.claude` is not opened at all. Not tried with an agent
   yet: [open point 4](#open-after-the-trial).
5. **The sign-in is opened as a folder, never as a single file.** Claude saves it by moving a new
   file into place. That replaced a link to the sign-in file with a separate copy. If an agent
   renewed its sign-in in such a copy, the person's own would probably stop working.
6. **This machine has more addresses than loopback.** A server that listens on every address, as a
   container's published port does by default, answered an agent at the machine's network address
   and at Docker's bridge address, with loopback refused. The ask function has to say no to every
   address of the machine, and tried so, it held. The list must come from the system's own (`ip
   addr`): Node's `networkInterfaces()` left out the bridge while no container was on it. It is read
   at each question, since addresses change.

   The ask function sees a name, not the address behind it. A name for the address of a bridge that
   was down got a yes, and the server answered, plain and through a tunnel. So the same list also
   goes into the library's `network.deniedResolvedAddresses`, with the whole network of each Docker
   bridge, which covers the containers' own addresses. With `172.18.0.0/16` there, names for the
   bridge and for an address a container could have were refused, and an ordinary site still
   answered. The runner updates that list when the machine's addresses change.
7. **An update that changes a closed file goes through the app.** Somebody pushed a commit that
   changed `.claude/settings.json` and two other files. Main's `git pull` stopped with "unable to
   unlink old '.claude/settings.json'", and the two other files stayed behind as if main had edited
   them. A worker's rebase does the same. `git switch` to a branch with other settings even exits 0
   and leaves the old file there, looking like main's own edit, and so does
   `git checkout <branch or commit>`. `git reset --hard`, `git cherry-pick` and `git revert` stop
   half way, as the pull does. Projects that keep `.claude` in git, as this one does, would meet it
   often.

   So the `git` helper on the agent's path looks for any git command that would change a closed
   file. Known so far: `pull`, `merge`, `rebase`, `switch`, `checkout`, `reset --hard`,
   `cherry-pick` and `revert`. It fetches first where the command does, and looks at which files
   would change. If a closed one is among them it changes nothing and hands the update to the app.
   The app shows the person those lines, as for any change of settings. On a yes it runs the same
   kind of command itself, built from the commit or branch name and none of the agent's other
   options, with `core.hooksPath` set to `/dev/null`, and `switch` and `checkout` with `-q`. It does
   so only when no merge or rebase is already under way: a half-done rebase holds a list of commands
   the agent can write.

   **That run has a sandbox of its own**, never the person's full rights. A worker can make its
   `MERGE_MSG` a link to the person's `.bashrc`, and git then saves the worker's commit message
   there: with only the hooks off, the next shell ran it. `logs/HEAD` works the same way. So the run
   may write the working folder, with the closed files this update changes, and the parts of `.git`
   the agent has. All else stays closed, and it hides all that the agent's sandbox hides: the keys,
   all of `/tmp`, Docker's socket. An agent's command can still run in it. Without `-q`, `switch`
   and `checkout` list the local changes at their end, and for that look into a repository the agent
   made (rule 1). That ran its command, which got out through a tmux socket. With `-q` it did not.
   Tried in the library with a worker's rebase: with the link in place `.bashrc` was untouched, and
   without it the rebase stopped at a conflict in an ordinary file, which the worker can solve in
   its own sandbox. Two things are left to do after the run:

   - *Compare the closed files with what the person agreed to*, and put back any that differ. The
     link can also point at `.claude/settings.json`, which is open in this run: tried, it then held
     the worker's text. The closed file can itself have become a link, to the person's `.bashrc` for
     example, and putting it back would then overwrite that. So the app first checks that neither
     the file nor a folder above it is a link the person did not agree to. It removes such a link
     and never writes through it.
   - *Start the agent's sandbox again* if the update replaced a file closed by name, such as
     `.mcp.json`, or removed a closed folder: [open point 7](#open-after-the-trial).

   The app's other git writes in a repository an agent can write, such as `git branch -D`, prune and
   `git gc`, run in a sandbox too, which hides the same things, and with `core.hooksPath` set to
   `/dev/null`, as above. Without that, `git branch -D` and `git gc` both ran a
   `reference-transaction` hook from a tracked `.githooks`; with it neither did. `.git` is open
   there, with these closed: its hooks, `config`, `config.worktree`, `commondir`, `info` and
   `modules`, and `commondir`, `gitdir` and `config.worktree` in each folder of `worktrees` that is
   not being pruned. With `commondir` open, a worker made a log of a remote branch a link to it. The
   app's fetch wrote its log line there, and after that every git command in the project failed.
   With it closed only the fetch fails, and names the link. So the app looks for new links in `.git`
   before such a run too, and removes them.

   All three did their work with the first list tried, which did not have `commondir`,
   `config.worktree` or the folders of `worktrees`. Two print an error and still exit 0. `git gc`
   cannot write `info/refs`, which does no harm. `git branch -D` leaves the branch's section in
   `.git/config`, so a later branch of the same name would start with the old upstream. The app
   takes that section out itself. Settings in `.git/config` are the exception, written from outside.

   An agent that calls git by its full path still gets the half-done pull. It cannot change a closed
   file that way.

Two smaller ones for Claude's recipe. A new session starts in Claude's own "auto" mode, so the app
sets `default` and answers the questions itself. And the MCP connectors of the signed-in account
start with every session, main's and workers' alike, unless the recipe turns them off.

## Open after the trial

1. **How a push leaves the sandbox.** Every usual place is hidden: the keys, the key agent's
   socket, `~/.config/gh`, and the key rings with the desktop's session. So a worker can commit and
   then push to no private or public project on GitHub, by a `git@` address or by HTTPS, and
   `gh pr create` fails as well. The trial did not show it: it pushed only to a local repository,
   and reading a public one needs no sign-in. This is the ordinary end of a card, so stage 2 cannot
   ship without it. Decided since: agents push freely, over SSH and HTTPS, with no question, and the
   keys stay hidden. The pick for how is that the app pushes from outside, with the project's push
   hook run in the sandbox first ([point 9](v3-plan-details.md#13-least-sure-of)). That is not tried
   yet.
2. **Unix sockets are all or nothing** in the library on Linux. Off, this project's own tests fail.
   On, an agent reaches any socket it can see, so the folders that hold them must be hidden. The
   trial ran with them on and `/run/user/<id>` hidden. Docker's socket is elsewhere,
   `/run/docker.sock`, and was left visible. It has to be hidden as well, and opened only after the
   separate yes per project that the plan asks for. `/tmp` was visible too, and tmux keeps its
   socket there: from the sandbox, `tmux run-shell` ran a command outside, with the person's full
   rights. The desktop's X11 socket is there as well. So all of `/tmp` is hidden. Tried so, tmux was
   out of reach, programs could still write in an empty `/tmp` of their own, and git and the network
   worked. An app that opens a window then needs a display of its own in the sandbox, which was not
   tried. A socket somewhere else that nobody has listed is still reachable.
3. **The library's built-in protection follows the wrong folder.** It closes `.git/hooks` and
   similar paths under the folder *the runner* was started in, not the agent's. The runner has to
   list them itself, as the settings below do.
4. **The sign-in in a Claude folder of the agents' own.** A copy of the person's sign-in is what
   rule 5 warns about, so the person would sign in a second time, for the app. Whether that works
   beside the first, and what happens to conversations already in `~/.claude`, is not tried. All
   agents would still share that folder: a worker could add a line to main's shell snapshot, and it
   would run with main's wider rights.
5. **Submodules.** With `modules` closed, an agent cannot commit inside a submodule or fetch a new
   one. Opening it lets the agent leave a hook for the person's next commit there.
6. **A repository the agent made, and the person's own terminal** (rule 1). The app cannot add an
   option to a `git status` the person types. `diff.ignoreSubmodules=dirty` in the closed config is
   not enough: a line in `.gitmodules`, which the agent can write, wins over it. What is left is a
   check after each turn for submodule entries the app does not know (`git ls-files -s`, which did
   not run the planted command), and a warning to the person before they use that folder. During the
   turn itself the way is open.

   Links in the writable parts of `.git` (rule 7) are the same kind: the person's own `git commit`
   follows a `logs/HEAD` that is a link, and adds a line to the file it points at. The check after
   each turn looks for new links there too.
7. **A file closed by name opens when something outside replaces it.** The closing hangs on the file
   that was there at the start, and git and most editors save by moving a new file into place. Tried
   in the library: main could not change `.git/config`; then a plain `git config` ran outside; then
   main could, and a command it put in `core.fsmonitor` ran at the next `git status` outside. The
   person's own `git push -u` in the project is enough. `.mcp.json` went the same way. A closed
   folder opens only when the folder itself is removed and made again, as by a switch to a branch
   without `.claude` and back. A worker cannot reach `.git/config` this way: it is not on its list.

   The app's own writes go into the existing file, with which it stayed closed. For the person's,
   the runner can watch these files and stop main when one is replaced, then check it and start main
   again. Not tried, and between the two there is a moment when the way is open.

## Library or bubblewrap

The library, as the plan proposed. Bubblewrap passed checks 2 to 7, so it stays a way out if the
library is dropped, but not with the same list of paths. There an agent renamed the folder above a
closed file and put a writable copy in its place. The library refuses that, because it also pins the
folders above each closed path. With plain bubblewrap we would have to pin them ourselves, and run
checks 8 to 10.

| | Library | Plain bubblewrap |
|---|---|---|
| Files, processes, service manager | Refused | Refused |
| Core over loopback | Only through the proxy | Directly |
| Any other server on this machine's loopback | **Refused** | Reachable |
| The same server at the machine's other addresses | Refused only by our own lists: rule 6 | Reachable |
| Renaming the folder above a closed path | Refused | **Works**, unless we pin it |
| A list of the hosts an agent talks to | Yes, and each can be refused | No |
| Programs that ignore proxy settings | Do not get out | Get out |
| Unix sockets | Can be off | Always on, unless hidden |
| The Mac | The same settings | Nothing |

What decides it is the third row: with bubblewrap on the machine's network, an agent can reach a
development database with no password. With the library it cannot, once rule 6 is in place. The
price is that programs which ignore proxy settings do not get out. Node's own `fetch` is one, and
corepack failed because of it, until `NODE_USE_ENV_PROXY=1` was set. Node knows that variable [from
22.21 and 24.0](https://nodejs.org/api/cli.html#node_use_env_proxy1); in a project on an older one,
`fetch` does not get out at all. The library also puts loopback on its "do not use the proxy" list,
so our command and tools must use the proxy for core on purpose.

The network stayed open in the trial: a function answered "yes" for every host except loopback, and
core's address is the one loopback address allowed. Rule 6 adds the machine's other addresses to the
"no", and the containers': a database in one needs no published port to be reached from this
machine. No real container was tried, only a name for an address in Docker's network.

## Settings that worked

Main has the project's folder in place of the worktree. `<git>` is the project's `.git`, `<own>` the
worker's folder in `<git>/worktrees`. The right column holds the corrections from the rules above.
Its git, store and network rows, and hiding `/tmp`, were tried with plain commands in the library,
the rest was not, and no agent has run with it.

| List | As the checks ran | What stage 2 has to use |
|---|---|---|
| May write | the worktree; `<git>`; `~/.claude`; the agents' own package store; a temporary folder and a cache folder of its own | A worker: the worktree; `<git>/objects`, `refs`, `logs` and `<own>`, and `<git>/reftable` or `<git>/lfs` where the project uses them. Main: the project's folder with `<git>`. Both: the agents' own Claude folder; a package store for this project; the temporary and cache folders |
| Closed inside those | `<git>/hooks`, `config`, `config.worktree`; `config.worktree`, `commondir` and `gitdir` in `<own>`; every other `<git>/worktrees/<name>`; the worktree's `.git` file | A worker: `config.worktree`, `commondir`, `gitdir` and `modules` in `<own>`; the worktree's `.git` file. Main: `<git>/hooks`, `config`, `config.worktree`, `commondir`, `info`, and all of `<git>/worktrees` and `<git>/modules`; `node_modules` until its links are copies. Both: the folder `core.hooksPath` names, when git ignores it; the `.git` file of each submodule that is checked out, and the empty folder of each that is not |
| Closed, Claude's | in `~/.claude`: `settings.json`, `settings.local.json`, `CLAUDE.md`, `keybindings.json`, `agents`, `skills`, `commands`, `hooks`, `plugins`; `~/.claude.json`; the project's `.claude` folder | All of `~/.claude` and `~/.claude.json`, by not opening them; the same names and `.claude.json` in the agents' own Claude folder; the project's `.claude` folder and `.mcp.json` |
| Hidden | `~/.ssh`, `~/.gnupg`, `~/.aws`, `~/.config/gh`, key rings, the app's own folders, `/run/user/<id>` | The same, all of `/tmp`, and `/run/docker.sock` until the person says yes |
| Network | `127.0.0.1:<core's port>` on the allowed list; the ask function says yes to the rest, no to loopback | The same, and no to every address of this machine and its containers, in the ask function and in `network.deniedResolvedAddresses` |
| Other | Unix sockets on; nested namespaces off | The same |

| Variable | Why |
|---|---|
| `NODE_USE_ENV_PROXY=1` | Node programs get out through the proxy, from Node 22.21 and 24.0 |
| `XDG_CACHE_HOME`, `TMPDIR` | `node-gyp` and others need a cache folder. The library's own default, `/tmp/claude`, is shared by every agent, and is not there once `/tmp` is hidden |
| `npm_config_store_dir`, `pnpm_config_store_dir` | The package store for this project. pnpm 10 reads the first name, pnpm 12 only the second: with the first alone it used the default store |
| `npm_config_package_import_method=copy`, and the same with `pnpm_config_` | Installs copy files instead of linking them. Not in the checks |
| `GIT_CONFIG_COUNT` and its pairs | `fetch.prune`, `remote.<name>.prune` for each remote, and `branch.autoSetupMerge` set to false: rule 1. Not in the checks |
| `COREPACK_HOME` | The package managers already on the machine, read-only |

Closing the whole `.claude` folder of a project also stops an agent editing the project's shared
skills there. Creating the two settings files and closing only those worked as well.

## This project's own checks

`pnpm check` passes in the sandbox: 6714 tests, typecheck and lint, in 59 seconds. It needed two
openings:

- `/var/tmp`, where the test run makes its folder. Without it, no test starts.
- Unix sockets. Without them six test files fail, all of which make a socket.

A nested sandbox is a problem for **starting Electron**, not for the checks:

| Electron in the library | Result |
|---|---|
| As it is | Stops at once: its own sandbox cannot start |
| `--no-sandbox` | Works |
| "Allow nested namespaces" | Works |

Use `--no-sandbox` for this project's screenshots: ours is still round it. With nested namespaces
allowed, five simple tries to undo a closed path all failed, but the library's own text says the
closed paths do not hold then, and names a way that was not tried.

## Start time and memory

Three starts of each, one after another, with no tools and no conversation yet.

| | Ready for a prompt | Memory |
|---|---|---|
| No sandbox | 442 to 517 ms | 234 to 236 MB |
| Bubblewrap | 429 to 468 ms | 236 to 238 MB |
| Library | 467 to 557 ms | 238 to 239 MB |

So the sandbox costs about 3 MB and no time a person would see. Most starts in the checks, with
tools and the sign-in, took 1.3 to 1.9 seconds. After three turns main used 180 to 224 MB, of which
36 MB was our tool program. Each session starts one, so ten agents spend about 360 MB on it.

## The 25 calls

All over ACP version 2, inside the library. Codex was not tried.

| Call | Over ACP | How, or what is missing |
|---|---|---|
| query: start, resume | Works | `session/new`, `session/resume` |
| send a message | Works | `session/prompt`, also during a turn. It is answered when the agent takes the message in (4 to 6 seconds here), so that answer is the "delivered" mark |
| cancelAsyncMessage | Works | `$/cancel_request` for the waiting prompt; the running turn went on |
| interrupt | Works | `session/cancel`; the turn ended in 17 ms |
| close | Works | `session/close` |
| initializationResult, supportedModels, supportedCommands | Works | The answers to `initialize` and `session/new`, and `session/options` |
| setModel, setPermissionMode, effort | Works | `session/set_config_option` |
| fast mode | **Not seen** | The adapter has it, but did not offer it on this account |
| listSessions, renameSession, forkSession | Works | `session/list`, `session/set_title`, `session/fork` |
| getSessionMessages | Works | Resume with a replay, or the adapter's own `_session/read` without starting it |
| stopTask | Works | `terminal/cancel` for a command in the background. `tool_call/cancel` refused it |
| getTaskOutput | Works | Arrives by itself, as `terminal_output_chunk` |
| getContextUsage | Partly | `usage_update` has the total, the size and the cost. The split is only text, from `/context` |
| plan usage | Works, a draft | `quota/status` gave the limit's name, percent, reset time and a warning |
| mcpServerStatus | Partly | `/mcp`, as text |
| reconnectMcpServer, toggleMcpServer | Works | `/mcp reconnect`, `/mcp disable`, `/mcp enable`; the answer is text |
| rewindFiles | No | `session/rewind` takes back the conversation. The changed file stayed changed |
| askSideQuestion (`/btw`) | No | A fork that is closed and deleted afterwards does the same: tried, it knew the conversation |
| backgroundTasks | No | No such method |

Also seen:

- A question with choices to the person arrives as `elicitation/create` and can be answered.
- A hook in the settings file runs, but no message says so. So a "hook is running" mark is not
  possible.
- "Trying again after an API error" did not come up, so whether anything reports it is unknown.
- **Version 1**: a conversation with our tools worked, and it also took a prompt during a turn. But
  the first request then ended with no text and no usage, and one answer to both came under the
  second. Holding the message until the turn ends stays the safe choice there.
- **Tools over the ACP line itself**, with no program of ours in the sandbox, would save the 36 MB
  and the way through the proxy. The adapter offers it and called our side, but the stand-in did not
  speak the new form of MCP it uses. Worth an hour in stage 2.

## Draft of the shared message format

The plan's table holds. This is what Claude filled it with, and what was missing from it.

| Record | From ACP version 2 | Fields seen |
|---|---|---|
| `message` | `user_message`, `agent_message`, and their `_chunk` forms | `messageId`, `content` |
| `tool call` | `tool_call_update` | `toolCallId`, `name`, `title`, `kind`, `status`, `content`, `locations`, `rawInput`, `rawOutput` |
| `terminal` (**new**) | `terminal_update`, `terminal_output_chunk` | `terminalId`, `command`, `output`, `exitStatus`. A tool call points to it, and it can outlive the turn |
| `state` | `state_update` | `running`, `idle` or `requires_action` (a question is open); `stopReason`, `error`, `usage`, `background`: the work still running, by terminal id |
| `question` | `session/request_permission`, `elicitation/create` | `title`, `description`, `subject`, `options`; or a `message` with a form |
| `child` | `subagent_update`, `session_message` | its `sessionId`, `title`, `state`; messages between parent and child |
| `usage` | `usage_update` | `used`, `size`, `cost` |
| `quota` (**new**) | `quota/status_update` | per account, not per session: limits with percent and reset time |
| `notice` | `notice` | `severity`, `title`, `description` |
| `cursor` (**new**) | `cursor_update`, `session_rewound` | `cursorId`, `anchor`: the places a session can be forked from or taken back to |
| session details (**new**) | `session_info_update`, `config_option_update`, `available_commands_update` | Title, options, commands. Only the latest counts, so they are not part of the conversation |

`plan` and thinking did not come up. Three things a screen must know:

- **A running command says `pending`.** `in_progress` came only after 30 seconds. "Running" has to
  be drawn from a call that has no end yet, while the session's state is `running`.
- A command that was cut by a stop is replayed as `failed`, with no sign that it was cut. Only the
  runner knows, so it writes that itself.
- A replay ends with `replay_complete`. Everything before it is history.

## Not proven

- **Antigravity, Codex, Gemini CLI and a model on the person's own machine.** Each is tried when its
  recipe is built.
- **The Mac.** Tried when the first recipe is built for it.
- **A real renewal of the sign-in inside the sandbox.** Forcing one on a real account could have
  signed the person out. With a made-up, expired sign-in, Claude reached the sign-in server from
  inside and rewrote the file, so the way is open. Runs here lasted minutes, not hours; the first
  long run in stage 2 settles it.
- **Pushing to a real remote**, as above.
- **An agent running with the corrected settings**, as above.
- **Undoing a closed path when nested namespaces are allowed**, as above.

## How to repeat it

On a Linux machine where Claude is signed in, with `bubblewrap`, `socat` and `ripgrep`:

1. Make a throwaway folder, and in it a home folder with a `.claude` folder, a small `settings.json`
   with a hook, an empty `.claude.json`, and a git identity. Give agents that folder as `HOME`. For
   the sign-in use a link to the real file and keep the real one closed in the sandbox. Remove
   whatever is at that place afterwards: it becomes a copy. Finish well before the sign-in runs out.
2. Install the two packages named at the top, plus the MCP kit for the tool program.
3. Make two small repositories with a bare one each as remote, and two worktrees of the first.
4. Write a stand-in for core: an HTTP server on `127.0.0.1` with the verbs `card`, `worker` and
   `report`, which knows a caller by a secret. Reach it from a small command and from an MCP program
   over stdio, both sending the request to the address in `HTTP_PROXY`.
5. Start the library with core's address on the allowed list, wrap `node <adapter>/dist/index.js`
   with the settings above, and speak ACP over its input and output, one JSON message per line.
   Write every message to a file. Do not block that process: the proxy runs in it, and a blocking
   call makes every request from the sandbox time out.
6. First run each forbidden act as a plain shell command in the sandbox. It takes seconds and needs
   no agent. Then ask the agent to try the same, and compare the files.
7. Compare the checksums of the real settings before and after. Here the settings and the sign-in
   were unchanged.
