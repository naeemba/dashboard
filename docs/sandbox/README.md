# Sandbox

Starts any program inside a sandbox, from a plain description of what it may do. Every limit is a
switch. It knows no agent by name: what an agent needs comes in a recipe.

Nothing in the app calls it yet: the runner of v3 stage 2 does. Linux only so far. A Mac goes
through the same code, was never tried, and says so in its notes. Windows has none.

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
  hold, in sentences for the person.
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

`true` is open. The caller asks the person first where the first value says so, and passes `false`
until they said yes.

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
`removeClosedPathsLeftBehind` does the same after a crash, and the app calls it at launch.

## Scenarios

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
  folder has this: the agent replaces `settings.json` with one that has a hook, and the next agent
  started outside runs it. The start says so in its notes. The check after each turn will find a
  swapped link and put it back; it is needed before agents run in the sandbox by default.
- **A link the request cannot tell is an agent's is followed.** Main can put a link to another
  linked worktree, of any project, where a worker's was, and the next worker there writes in that
  one. The same goes for a folder that only another project's agent may write. The runner knows
  every project and has to look.
- **The git folder that main's `.git` names is opened.** Where the project has no repository, or its
  `.git` is a link, main can make `.git` lead to another project's git folder. The next start of
  main there can delete that project's branches, unpushed work with them. Its hooks and settings
  stay closed only while git settings are. With those open, main can also change a `.git` that is a
  file (a submodule, a git folder kept apart), and the next start can write a hook in the other
  project, which runs outside at the person's next commit there. A worker's is checked, but main can
  also write a whole repository of its own, with a record of the worktree, and name that. The
  request cannot tell whose git folder it is: the runner has to compare it with the one the project
  had, whatever the switches say.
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
- The check of the project's hooks at the start and the end of a turn.
- The checks after a turn: a repository an agent made and added as a submodule, a link in `.git`, a
  closed file replaced, and `.git/config` replaced from outside, which opens it
  until the next start.
- In the same check, a settings link the agent swapped, found and put back. **Needed before agents
  run in the sandbox by default.**
- Telling the person when a file made for them, such as `.mcp.json`, gets content.

For the runner:

- Before a worker starts, check that its folder is still the worktree the app made (see Known gaps).
- Before main or a worker starts, check that the git folder its `.git` leads to is still the
  project's own. A look at the folder's path alone misses a rewritten `.git` (see Known gaps).
- Build `sandbox-runtime-worker.mts` as a file of its own, with the library beside it, unpacked.
- Start from a folder that is no project: the library closes some paths under it by itself.
- Name every folder by its whole path: a relative one is taken from the folder the app runs in.
- Install a new worktree's packages outside the sandbox, as today, before the agent starts.
- Call `removeClosedPathsLeftBehind` at launch, and pass the person's package store in
  `moreFolders`.
- The settings' rows, the questions to the person, and a try on a Mac.
