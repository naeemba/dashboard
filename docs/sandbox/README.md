# Sandbox

Starts any program inside a sandbox, from a plain description of what it may do. Every limit is a
switch. It knows no agent by name: what an agent needs comes in a recipe.

The runner starts every agent over ACP in it ([agents](../agents/README.md#the-runner)). Linux only
so far. A Mac goes through the same code, was never tried, and says so in its notes. Windows has
none.

## Files

Folder: `src/main/sandbox/`.

- What a caller says, and the switches with their first values: `sandbox-request.ts`
- Which switches of one set are looser than another's: `looser-switches.ts`, tested by
  `src/main/agents/profiles/held-profile.test.ts`
- The request's folders by where they really are: `real-request.ts`, `real-request.test.ts`,
  with the links followed by `src/main/app/real-path.ts`
- The lists of paths and hosts, as a pure function: `sandbox-rules.ts`, `sandbox-rules.test.ts`
- What git keeps where, read from the disk: `git-facts.ts`, `git-facts.test.ts`
- Closed paths made before the start and taken away after: `closed-paths.ts`,
  `closed-paths.test.ts`
- The look after a turn: `turn-check.ts`, `turn-check.test.ts`. What it uses: the project's hooks in
  `hook-files.ts`, git's folder and submodules in `planted-in-git.ts`, links to settings in
  `settings-links.ts` (`settings-links.test.ts`), what the checked out commit has in
  `committed-files.ts`, and what the person was last shown in `last-shown.ts`. `held-folder.ts`
  keeps a folder from being swapped while the app changes something in it
- The start: `start-in-sandbox.ts`, `start-in-sandbox.test.ts`, `cannot-start.test.ts`
- What a machine lacks for one, told without a start: `missing-sandbox.ts`
- The one file that knows the library, run as a thread for each program (sandbox-decision-1):
  `sandbox-runtime-worker.mts`
- The programs that run outside the sandbox, and where they may be found: `outside-programs.ts`,
  `outside-programs.test.ts`
- Real starts, in throwaway repositories: `sandbox-fixture.ts`, `sandbox-switches.test.ts` (each
  switch both ways), `package-store.test.ts` (an install)

## A start

`startInSandbox(request, program, options)`. The request names the role (a worker with its
worktree, main with its project, the manager with a folder), the recipe, the switches, more folders
to open, and the app's own folders to hide. It answers one of:

- `{ refused }`: nothing was started, and why.
- a process with `isProtected: true`, and `notes`: what the switches ask for and this start does not
  hold, in sentences for the person. Its `look` is the check [after each turn](#after-each-turn).
- a process with `isProtected: false` and the reason. Only with the `sandbox` switch off.

With the sandbox on, whatever goes wrong before the program runs is a `{ refused }`: a folder that
cannot be made, a working folder that is gone, a repository git cannot read (in git's own words).
With it off, a program that cannot start rejects.

`ended` settles with the exit code and signal. It has a `reason` when the app itself stopped the
program: its proxy died, and nothing outside could be reached any more. On the machine's own
network there is no proxy to lose, and the program goes on.

It never starts a program without the sandbox by itself. A caller that wants that after a refusal
asks again with the switch off.

Before the program, `true` runs under the very same rules. So a Linux that forbids the sandbox, or
a path that cannot be closed, is a refusal and not an agent that dies at once.

A start takes 0.2 to 0.3 seconds more than one without, and about 25 MB while the program runs (the
thread, and the library's own helper).

## The switches

`true` is open, but for `sandbox` and `hookNotice`. The caller asks the person first where the first
value says so, and passes `false` until they said yes.

| Switch | First value | Closed | What open costs |
|---|---|---|---|
| `sandbox` | on | | Off: the person's full rights |
| `localServers` | open | No server on this machine or in its containers, but the app's own | An agent can change another project's local database (sandbox-decision-2) |
| `sharedTemporaryFolder` | open | `/tmp` and `/var/tmp` are empty ones of its own | Through a tmux socket there, a command runs with full rights |
| `submoduleCommits` | open | Submodules' git folders are read only | A hook left in one runs at the person's next commit there |
| `pushing` | open | What a push signs in with is hidden, and git refuses with `pushing-is-off` | A push nobody looked at. See Known gaps for hidden keys |
| `internet` | open | A list of sites: nothing else is reached | Anything the agent reads can be sent anywhere |
| `agentSettings` | closed | The recipe's settings are read only | A hook an agent writes there runs outside the sandbox |
| `gitSettings` | closed | Hooks and config are read only | A hook runs at the person's next commit |
| `hookNotice` | on | | Off: nobody is told that an agent changed a hook of the project's own |
| `docker` | closed, asked once per project | Its sockets are hidden | A container can mount the whole disk |
| `readableKeys` | hidden | Key folders are empty, key variables dropped | An agent can read and send them |

## What every start holds

- It may write its project or worktree, the recipe's folders, a cache of its own, the folders the
  caller adds, and the parts of `.git` it needs. A worker gets `objects`, `refs`, `logs`,
  `reftable`, `lfs` and its own worktree's folder, so what is added to `.git` later is closed
  without being named. Main gets all of it but hooks, config, `info` and `worktrees`.
  Where a main checkout's `.git` is a file (a git folder kept apart, a submodule), that file is
  closed too: it could name a copy with hooks of the agent's own. A `.git` that is a link stays
  open, since closing it would close the git folder it leads to, and a note says so.
- A folder it may write is named by where it really is, so a project or an agent's folder that is
  reached through a link is writable. The library passes over a link without a word.
- A link in a place an agent may write (`/tmp`, `/var/tmp`, another open folder) is not followed:
  the agent would choose what the next start opens. A folder reached through one is a refusal that
  names the link. A worker's folder has to be the top of a linked git worktree that the repository
  has on record at that place, or the start is refused: a link main put in its place could lead to
  the home folder, and a `.git` main wrote in it to another project's git folder.
- With agent settings open, a settings file outside the agent's folder (`~/.agent.json`) is opened
  by itself, and made first when it is missing. A note says that it cannot be replaced by a new
  file. One that is a link inside the agent's folder is not followed, and a note says that too.
- With `readOnly`, the project, its git folder and the folders the caller adds can be read only, and
  pushing, the shared `/tmp` and Docker are closed. With the sandbox switched off it is refused.
- `gitFolder` is the project's own git folder as the caller knows it. A project or worktree whose
  `.git` leads to any other is refused, so main cannot make the next start open another project's.
- A link in one of `agentFolders`, every folder any agent may write, is not followed either.
- It may read everything else that is not hidden.
- The app's folders and `/run/user/<id>` are hidden. The session bus is in the second, and through
  it the service manager starts a program outside.
- Folders on the `PATH` are passed by where they really are. fnm's are links in `/run/user/<id>`,
  and the program would quietly get another version of Node.
- What makes the sandbox (`bwrap`, `socat`, `systemd-run`) is looked up on the app's `PATH`, not the
  program's, and never in a folder the program may write. An agent's own `bwrap` in a
  `node_modules/.bin` would run with full rights.
- A hooks folder that `core.hooksPath` names is closed where no `git status` shows a change in it:
  ignored, inside `.git`, or outside the project where the program may write.
- Git settings that would fail are turned off through the environment: pruning at a fetch for a
  worker, recording an upstream, and signing while the keys are hidden, by `readableKeys` or by
  `pushing`. With both open, the GPG agent's sockets are shown, so a signature works.

A closed path that is missing is made first: a folder, or a file with the text the recipe gives, and
a line in `.git/info/exclude`. What was made is noted in `closed-paths.json` before it is made.
It is taken away, unless somebody has written in it, once the project's last program has ended and
no other project's program relies on it: an agent's own settings are shared by all of them.
What each process's programs rely on is in `holds-<pid>.json` beside it, with the boot it is from,
since an update has two runners at work for a while. `removeClosedPathsLeftBehind` does the same
after a crash, and the app calls it at launch.

## After each turn

Some things an agent may write act later, outside the sandbox. The app looks for them, undoes what
is surely not the person's, and tells the rest. It never asks. The runner looks when a turn begins
and ends, when work in the background ends, and once more when the agent is gone, so also with the
app closed ([when, and how the person hears of it](../agents/README.md#the-runner)).

| What is found | What happens |
|---|---|
| A link on the way to a closed file was swapped, such as `~/.claude/settings.json` into a dotfiles folder | The link is put back. What stood there is moved aside, to `<name>.set-aside-<id>` beside it, and told |
| Such a link is one the project tracks, and what stands there now is what the checked out commit has, as after `git switch`, or the one being applied, as in a rebase stopped at a conflict. A stopped merge may have some files from each | It is told. Nothing is undone, or the branch would look edited. When that is another link, a later change to what it leads to in the project is told as well |
| A hook of the project's own changed | The difference is shown. Nothing is undone |
| A new submodule entry with a repository in it, or a known one whose repository was swapped for one of its own | A warning that names its settings. Nothing is undone |
| A new link in git's folder, in place of a file only git writes: a log, `MERGE_MSG`, `index` and the like | The link is removed, and what it led to is told. Where it cannot be removed (its folder is not writable, or on a Mac) a warning says to delete it, and that it is no link of yours |
| Any other new link in git's folder | A warning. People share `objects` or `logs/refs` between checkouts that way |
| A folder among the hooks or in git's folder that cannot be opened: it or one above it is closed, or its path is too long | It is named, and the rest is still looked at. Hooks and links in it are compared with what was last seen once it opens again |

- **Nothing is written through a link.** A swapped one is moved as it is, whatever it leads to. When
  the folder it is in is itself reached through a link by now, nothing is changed, and that is told.
  On a Mac nothing is put back or removed yet, only told, and the person has to put a link back:
  holding a folder in place needs Linux's `/proc`.
- **Hooks are read from the disk**, never asked of git: an agent can write what git answers from.
  All files of the folder `core.hooksPath` names count, with their mode, and for a link where it
  leads. For Husky 9's `.husky/_` it is the folder above. One outside the project is closed, not
  read. One look reads 256 MB of hooks, the smallest first. Past that a file's size and time of
  change tell its versions apart. Other agents go on while the look reads.
- **A long change is cut** at 200 lines, the added ones first. How many added and removed lines are
  left out is said. One notice shows 400 lines of all hooks, those that were there before first; the
  rest are only named.
- **Each thing is told once**, also while `last-shown.json` cannot be written. It is compared with
  what the person was last shown, or with what was there before the first agent. That is in
  `last-shown.json`, in the runner's folder, which no agent sees (sandbox-decision-4). A hook shown
  in one worktree is not shown again when a rebase brings it to another. One that no worktree had is
  shown at the first look in a new worktree: an agent can commit a hook without having it in its
  own. With `hookNotice` off nothing is noted, so switched on again it shows what changed.
- An agent's links count as held until its last look is over, so another agent that starts meanwhile
  does not take a swapped one for the person's. A link that went with its worktree is no news.
- **What cannot be looked at is told, and the rest is looked at.** An agent that makes its index
  unreadable hides its submodules by that, not a hook it changed.
- A git that gives no answer within 30 seconds is stopped, in a look and at a start: the look says
  so, and the start is refused.
- A runner that was killed looks at nothing. The app puts the links back when it notices, or at its
  next launch, and the rest is found when the next agent starts there.
- A look takes about 11 ms in this repository, and noting what is there before the first agent 0.1
  s.

An agent without the sandbox has the person's full rights, and nothing is looked at.

## Scenarios

- An agent moves a file over the link `~/.claude/settings.json`: at the end of the turn it is a link
  again, the agent's file is beside it, and the person is told.
- An agent adds a line to `.githooks/pre-commit` and hides it from `git status`: the line is shown,
  once.
- An agent makes a repository and adds it with `git add`: a warning comes, and the look itself does
  not run the command in its settings.
- An agent switches to a branch that has a folder where `main` has the link `.claude`: the folder
  stays, `git status` is clean, and the person is told.
- An ordinary turn (files, commits, branches, a stash, a clean-up) shows nothing.
- A worker commits in its worktree. It cannot write in the project's checkout or another worktree.
- With local servers open, an agent reaches the person's database, and the person's browser reaches
  a server the agent started.
- With the internet limited to a list, a listed site answers and another does not.
- Bubblewrap is not installed: nothing starts, and the answer names it.
- The app is killed while an agent runs: the next launch takes the made files away.
- An agent's own install copies packages from the person's store, and an edit in one of them stays
  in its worktree. The app installs a new worktree's packages outside, with links
  (sandbox-decision-3).

## Known gaps

- **A closed file that is a link can be swapped.** The sandbox cannot hold a link in place, so an
  agent can move a file of its own over it. A person whose agent settings are links into a dotfiles
  folder has this: the agent replaces `settings.json` with one that has a hook, and an agent started
  outside runs it. The start says so in its notes. The link is put back [after the
  turn](#after-each-turn), so until then the way is open.
- **What the look after a turn does not see**:
  - what a hook calls, such as a file in `node_modules`, and what a link in the hooks folder leads
    to;
  - what changes later behind a link that a commit put in a settings link's place, when it leads to
    the project's top folder, into git's or outside the project; what is in a folder there that is
    closed, which is said; and what a link inside a folder leads to, whether the commit put that
    folder or a link to it there;
  - hooks in the project's top folder itself (`core.hooksPath` set to `.`);
  - that a folder in a settings link's place came from git, when no commit has it that way: after
    `git merge --squash` before the commit, or when a stopped merge put the changes of both sides in
    one file. The folder is moved aside and the link put back;
  - inside a real submodule, whose settings an agent may write while `submoduleCommits` is open;
  - who made a change: a hook the person edited while an agent ran is shown too, and a settings link
    they replaced in that time is put back, with their file kept aside.
- **A list of sites and open local servers do not go together well.** Local servers then answer only
  programs that use the proxy for them, and the browser does not reach the agent's. A note says so.
- **A listed name can lead to a container started later.** With a list of sites and local servers
  closed, a network Docker makes after the start is not refused for a site on the list, as it is
  when the internet is open: the ranges are read again only when a site not listed is asked about.
  Found by reading, not tried.
- **A push needs a sign-in**, which is hidden with the keys. Until the app pushes from outside, a
  push to a remote that asks for one fails even with pushing open.
- With pushing off, git refuses a push to every remote known at the start. An address typed by hand
  that needs no hidden key (a path, one that holds a password) still takes a push when the person's
  own `url.<address>.pushInsteadOf` matches it, or the agent turns our setting off. A git from
  before empty values cleared a list (2.56 does) still pushes to a remote with a `pushurl` too.
- Commits are not signed while the keys are hidden. With keys readable, a GPG signature needs the
  person's GPG agent to be running: a program inside cannot start it, and the commit fails.
- Each commit a worker makes prints `error: Unable to create '<project>/.git/packed-refs.lock':
  Read-only file system` (git 2.56), and so do `git switch -c`, `git stash pop` and `git rebase`.
  The work is done and the exit code is 0. The runner has to tell the agent. Deleting a branch or a
  tag does fail, even one the worker made.
- A key that is a link inside a hidden folder can be read where it really is: `~/.ssh/id_test`
  linked to `dotfiles/id_test` is gone by its first name, and `cat dotfiles/id_test` prints it. A
  key folder that is a link itself is hidden.
- A program and its words together may take 128 KB, quotes counted several times, where a start
  without the sandbox allows that for each word. A longer one is refused, so the runner passes a
  long prompt on stdin.
- `~/.npmrc` stays readable, since private registries need it, and its token with it.
- A package manager version that corepack has not fetched yet cannot be fetched inside.
- A Docker socket that appears after the start is not hidden.
- Docker over the network (`DOCKER_HOST=tcp://...`) stays in reach with the switch closed. A note
  says so.
- On the machine's network, a program that listens on an abstract Unix socket is reachable, an X11
  server for one.
- The library always lets a program write `~/.npm/_logs` and one debug folder of its own.
- The real starts are skipped where bubblewrap, socat or ripgrep is missing, with the reason in the
  suite's name. CI's machine is one of those.

## What comes next

Left out of this part on purpose:

- Git updates that change a closed file (`.git/config`, an upstream, a branch deleted), handed to
  the app. The app's own deletes, prunes and clean-up, run in a sandbox with hooks off.
- Pushes made by the app, from outside, with the person's sign-in.
- In the check after a turn: a closed file, such as `.git/config`, that was replaced from outside,
  which opens it until the next start.
- Telling the person when a file made for them, such as `.mcp.json`, gets content.

For the app:

- The settings' rows, the questions to the person, and a try on a Mac.
