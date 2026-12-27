# Sandbox

Starts any program inside a sandbox, from a plain description of what it may do. Every limit is a
switch. It knows no agent by name: what an agent needs comes in a recipe.

On Linux it needs `bubblewrap`, `socat` and `ripgrep`, which the `.deb` and the `.rpm` depend on
(`forge.config.ts`). It needs no Claude: [the clean
machine](../workflow/README.md#the-clean-machine) shows that in CI.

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
  `settings-links.ts` (`settings-links.test.ts`), links in a closed settings folder in
  `settings-folders.ts` (`settings-folders.test.ts`), settings in the folders below the project's in
  `settings-below.ts` (`settings-below.test.ts`), what an agent reads behind any of them in
  `settings-behind.ts`, what the checked out commit has in `committed-files.ts`, and what the person
  was last shown in `last-shown.ts`. `held-folder.ts` keeps a folder from being swapped while the
  app changes something in it
- The start: `start-in-sandbox.ts`, `start-in-sandbox.test.ts`, `cannot-start.test.ts`
- What a machine lacks for one, told without a start: `missing-sandbox.ts`
- The one file that knows the library, run as a thread for each program (sandbox-decision-1):
  `sandbox-runtime-worker.mts`
- The programs that run outside the sandbox, and where they may be found: `outside-programs.ts`,
  `outside-programs.test.ts`
- The way out for a push, `gh` and an update of closed files, in `src/main/door/`
  ([the door](#the-door)):
  - Outside: `door.ts`, what a request may ask in `door-protocol.ts`, the pieces on the socket in
    `frames.ts`, git's connections in `transport.ts`, which repositories they may go to in
    `reach.ts`, which branches a push may go to in `pushed-refs.ts`, the ssh to use in
    `ssh-program.ts`, the files of Git LFS in `lfs-outside.ts`, the objects a push sends in
    `lent-objects.ts`, the empty repository they are
    made from in `outside-repository.ts`, addresses in `address.ts`, the upstream in `upstream.ts`,
    `gh` in `gh-outside.ts` and `glab-outside.ts` with their lists in `gh-command.ts`,
    `glab-command.ts` and `graphql.ts`, what the two share in `forge-outside.ts` and
    `forge-command.ts`, the secrets in their answers in `secret-fields.ts`, updates in
    `closed-update.ts` and `closed-files.ts`, the question in `person-asked.ts`, and every start of
    a program in `run-outside.ts`
  - Inside, one bundle (`agent-helper-cli-entry.ts`, `vite.agent-helper.config.ts`):
    `helper-git.ts`, `helper-remote.ts`, `helper-lfs.ts`, `helper-forge.ts`, `git-words.ts`,
    `real-git.ts`, `call-app.ts`
  - Tests: `door-push.test.ts`, `door-clone.test.ts`, `door-gh.test.ts`, `door-glab.test.ts`,
    `door-lfs.test.ts` and `door-update.test.ts` against the real sandbox (`door-fixture.ts`),
    `door-parts.test.ts`, `lfs-parts.test.ts`, and one beside each list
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
| `pushing` | open | A push, and a `gh` or `glab` command that changes something, are refused in one line. Fetching and reading work | A push nobody looked at: main's to any branch, a worker's to its own (sandbox-decision-11) |
| `workerMerging` | closed | A worker's `gh pr merge` or `glab mr merge` is refused, and main merges | A worker merges the pull request of its own branch before anybody looked at it |
| `internet` | open | A list of sites: nothing else is reached | Anything the agent reads can be sent anywhere |
| `agentSettings` | closed | The recipe's settings are read only, and in a project those of every agent (agents-decision-12), and an update that changes the project's asks the person | A hook an agent writes there runs outside the sandbox |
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
  pushing, the shared `/tmp` and Docker are closed. With the sandbox switched off it is refused,
  but for an agent only asked what it has (`mayGoWithout`), on a machine that has no sandbox.
- `gitFolder` is the project's own git folder as the caller knows it. A project or worktree whose
  `.git` leads to any other is refused, so main cannot make the next start open another project's.
- A link in one of `agentFolders`, every folder any agent may write, is not followed either.
- It may read everything else that is not hidden.
- The app's folders and `/run/user/<id>` are hidden. The session bus is in the second, and through
  it the service manager starts a program outside. The system's keyring is reached over it too, so
  an agent that keeps its sign-in there finds none ([Antigravity](../agents/README.md#antigravity)).
  Of the app's, a chat that goes on from another reads one folder, with the conversation carried
  into it ([docs/agents](../agents/README.md#on-another-agent)).
- The sign-in of `gh` and `glab` is hidden in the usual folders and in the ones `GH_CONFIG_DIR` and
  `GLAB_CONFIG_DIR` name, while `readableKeys` or `pushing` is closed.
- The cloud, cluster, Docker, GPG and `pass` keys are hidden while `readableKeys` is closed, in the
  usual places and where `AWS_SHARED_CREDENTIALS_FILE`, `AWS_CONFIG_FILE`, `AZURE_CONFIG_DIR`,
  `CLOUDSDK_CONFIG`, `GOOGLE_APPLICATION_CREDENTIALS`, `KUBECONFIG` (each file of its list),
  `DOCKER_CONFIG` (its `config.json`), `GNUPGHOME` and `PASSWORD_STORE_DIR` say.
- Any of these variables counts only when it is in the environment the app itself was started with
  ([a known gap](#known-gaps)), and has to name its place by a whole path or one from `~`: a
  relative one is not hidden.
- Two things of the app are shown again, when the request names them: its line (`appAddress`, one
  port on loopback, and through the sandbox's proxy only that port when there is a list of sites),
  and the folder of its commands (`commands`), read only. What a session may ask over the line is
  [the command's](../command/README.md#from-the-sandbox) to say.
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
It is taken away, unless somebody has written in it or it is a `.gitignore` with a `node_modules`
beside it by then, once the project's last program has ended and no other project's program relies
on it: an agent's own settings are shared by all of them. In a project that is only read, just the
files the agent would write itself are made (`needed`), where their folder is there: it ends
when it cannot write them. Those in the home folder are made at every start, and one marked `always`
together with its folder. At every level they are made in the folders above the project too, up to
the top of its repository, since a project can be a subfolder of one. Outside a repository that goes
on to the root, as OpenCode does. What each process's programs rely on is in `holds-<pid>.json`
beside it, with the boot it is from, since an update has two runners at work for a while.
`removeClosedPathsLeftBehind` does the same after a crash, and the app calls it at launch.

## After each turn

Some things an agent may write act later, outside the sandbox. The app looks for them, undoes what
is surely not the person's, and tells the rest. It never asks. The runner looks when a turn begins
and ends, when work in the background ends, and once more when the agent is gone, so also with the
app closed ([when, and how the person hears of it](../agents/README.md#the-runner)).

| What is found | What happens |
|---|---|
| A link on the way to a closed file was swapped, such as `~/.claude/settings.json` into a dotfiles folder | The link is put back. What stood there is moved aside, to `<name>.set-aside-<id>` beside it, and told |
| Such a link is one the project tracks, and what stands there now is what the checked out commit has, as after `git switch`, or the one being applied, as in a rebase stopped at a conflict. A stopped merge may have some files from each | It is told. Nothing is undone, or the branch would look edited. When that is another link, or a folder with links in it, a later change to the settings an agent reads through them is told as well |
| What a link in a closed settings folder leads to changed, such as `.claude/settings.json -> ../notes/x.json`, where the agent may write that | It is told. Nothing is undone |
| Settings of an agent in a folder below the project's, such as `packages/api/opencode.json` | It is told. Nothing is undone |
| A hook of the project's own changed | The difference is shown. Nothing is undone |
| A new submodule entry with a repository in it, or a known one whose repository was swapped for one of its own | A warning that names its settings. Nothing is undone |
| A new link in git's folder, in place of a file only git writes: a log, `MERGE_MSG`, `index` and the like | The link is removed, and what it led to is told. Where it cannot be removed (its folder is not writable, or on a Mac) a warning says to delete it, and that it is no link of yours |
| Any other new link in git's folder | A warning. People share `objects` or `logs/refs` between checkouts that way |
| A folder among the hooks or in git's folder that cannot be opened: it or one above it is closed, or its path is too long | It is named, and the rest is still looked at. Hooks and links in it are compared with what was last seen once it opens again |

- **Nothing is written through a link.** A swapped one is moved as it is, whatever it leads to. When
  the folder it is in is itself reached through a link by now, nothing is changed, and that is told.
  On a Mac nothing is put back or removed yet, only told, and the person has to put a link back:
  holding a folder in place needs Linux's `/proc`.
- **Behind a replaced settings link only what the agent reads is looked at**: the files and folders
  its recipe names in its settings folder (`reads`), each followed to its end, also into git's
  folder or outside the project. So `.claude -> .` costs a few reads, and work in the project is
  told only where it touches one of these names, such as a `hooks/` folder of its own code at the
  top: the agent reads that as well. The notice names the files that changed, not their lines, those
  the recipe names first. A recipe that names none has the whole folder looked at. A named folder is
  said to have too much in it past 1000 files, folders and links, those behind its links counted,
  and a change in it is not told.
- **Behind the links in a closed settings folder** the same names are looked at, in the person's own
  folders and the project's, and only where the agent may write: not what is closed, or in a
  dotfiles folder it cannot reach. It is compared with what was there when this agent started, which
  is not told (sandbox-decision-8). The limit of 1000 does not count what is in the closed folder
  itself, as plugins alone can be more. It does count what the agent cannot write behind the links,
  as each is a read: with a skill linked to a checkout of 1005 files, a change behind another
  skill's link is not told either. What cannot be looked at from the start on is in the start's
  notes. When a link on the way to the folder was replaced by a commit, the notice of that link
  covers it.
- **Settings below the project's folder are looked for by name**, in every folder but `.git` and
  `node_modules`: those every recipe closes at the top, whichever agent runs
  (sandbox-decision-13). What was there when this agent started is not told. Of `.claude`,
  `.opencode` and the like the files the recipe names count, skills among them. A link is
  followed, also one to a folder that the agent may write outside the project. The nearest 20,000
  folders, 20,000 links and 20,000 settings are looked at, and a look that leaves some out says so.
  A folder of the person's that cannot be opened is named. With `agentSettings` open, or a project
  that is only read, nothing is looked for.
- **What is new to the look after one that could not see everything**, past a limit or in a folder
  that could not be opened, is told as "New, or not looked at before", as it can have been there all
  along. So behind links too.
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
  next launch, and the rest is found when the next agent starts there. Not a change behind a link in
  a settings folder: the next start takes that as known.
- A look takes about 11 ms in this repository, and noting what is there before the first agent 0.1
  s. With 10,000 files and folders in the person's own settings folders a look takes
  about 0.1 s more. The folders below the project's take 5 ms in this repository, 0.3 s where
  there are 20,000, 1.3 s with 20,000 links in them, and 3 s with 20,000 settings, in which other
  agents go on.

- The last look comes after [the door](#the-door) has put back the closed files the agent changed
  since an update. The look at the end of the turn is left to it when the agent is stopped then. So
  what the app put back is told by the door, and not as a change of the agent's.

An agent without the sandbox has the person's full rights, and nothing is looked at.

## The door

A push needs the person's sign-in, which is hidden from the agent. So the runner opens a door for
each agent it starts in the sandbox: a socket and three small programs (`git`, `gh` and `glab`)
in a folder that only this agent sees, cannot write, and has first on its `PATH`. It is the
runner's, so all of it works with the app closed. An agent in no repository has none, and without a
sandbox git, `gh` and `glab` work by themselves.

An agent can speak to the socket without the programs. So whatever they say is only the agent's
word, and every check that counts is made outside.

**Pushing and fetching.** The agent's own git runs in the sandbox and does all of the work: hooks,
`--no-verify`, options, output and exit code are git's own. Only its connection to a server is
made outside, over SSH and HTTPS (sandbox-decision-5). The `git` on the agent's `PATH` puts two
helpers in the place of what git starts for one: `GIT_SSH_COMMAND`, and `GIT_EXEC_PATH`, a folder
with links to git's own programs and ours for HTTPS. Every git it starts has them too, so a clone,
`git submodule`, an alias and an address typed by hand go the same way (sandbox-decision-10).
Outside:

- **A push** goes only to an address in the project's closed git config, after the person's own
  `insteadOf`: a remote's, or a submodule's (`submodule.<name>.url`, which `git submodule init`
  writes). An address the agent typed or set with `-c` is refused, unless it is one of those.
- **A worker pushes only to the branch it was started on** (sandbox-decision-11): to no other
  branch and no tag, and in a submodule to the branch of that name. The app reads the references git
  sends, never the agent's command. A push to several, of which one is refused, changes none. A
  signed push over SSH is refused. `push.followTags` and `push.gpgSign` of the person's are off for
  a worker, and its `push.default` is `current`: a tag, a signature or, with `matching`, another
  card's branch would have its every plain push refused.
- **A read** goes there too, and to any repository on a server the project has a remote on. With a
  remote on `forge.example`, by either way, that is `https://forge.example` and
  `git@forge.example`. Another port, another user of ssh and plain `http://` count only when a
  remote has them. A remote at an SSH alias (`git@github.com-work:owner/name`) counts for the host
  the person's ssh settings give it.
- For any other server the helper starts the ssh or HTTPS program git meant, in the sandbox and with
  no sign-in: a public repository elsewhere is cloned as ever. An `-c core.sshCommand` is not seen
  there; `GIT_SSH_COMMAND` and the config's are. A program that is not `ssh` by its name gets no
  `-o`, which it may not know: the server then speaks git's older protocol.
- git runs in an empty repository made for that one command, with no hooks. A push over HTTPS gets
  links to the objects of the project, or of the submodule or clone in its folder that it is from.
  Two files there tell git more, `shallow` and `objects/info/alternates`, and git prints a line it
  cannot use. An agent can make one a link to a key, so the app reads them itself, follows no link
  and passes on only hashes and folders the agent can see (`lent-objects.ts`). Of the
  settings it gets the person's own and, from the project's config file, the ones about signing in.
  Nothing an agent can write is read as a setting.
- For SSH, `git-upload-pack` or `git-receive-pack` with the path is all that is run on the remote.
  For HTTPS, `git remote-https` runs, and hears only the lines it needs for a fetch or a push.
- Reading the settings is held to 10 seconds, 16 MB of output and, on Linux, 256 MB of memory: git
  takes a file they include, or `objects/info/alternates`, in whole, and an agent can make either
  as large as it likes. Past that the command is refused and says why.
- git's `store` helper for passwords is asked and never told to save: it replaces its file, and one
  hidden by its name would be in sight of agents that already run.

**Git LFS.** The agent's git-lfs runs in the sandbox, from the push hook, a checkout or by hand, and
finds out which files have to go or come. For each one it asks the app, by the file's hash
(sandbox-decision-12). Outside, the person's git-lfs carries it in the same kind of empty
repository: `git lfs push --object-id` for one that goes, `git lfs smudge` for one that comes.

- The same places count as for git: files come from any repository on a server the project has a
  remote on, and go only to a remote or submodule. With pushing off none goes.
- A server for the files alone counts when the project's closed git config or the person's own
  settings name it (`lfs.url`, `lfs.pushurl`, `remote.<name>.lfsurl`, `lfspushurl`). `.lfsconfig` is
  a file an agent writes, so one named only there is not signed in to: `git config lfs.url
  <address>`, run by the person, opens it from the agent's next start. A `.lfsconfig` that
  names another repository (`<address>.git/info/lfs`), as in a fork, counts as that repository. One
  that names the project's own over https, in a project cloned over ssh, goes to the remote's
  address, also where that has an SSH alias.
- What an agent sends has to have the hash and size it says.
- For any other server git-lfs goes by itself, with no sign-in. So it does everywhere when the
  person has it use a transfer program of their own (`lfs.standalonetransferagent`).
- The app needs `git-lfs` on its own `PATH`, where no agent can write.

After `git push -u` the app writes the upstream in the project's config, which is closed to the
agent.

**`gh`.** It runs outside with the person's sign-in, for the commands on a list, with their options
on one too (sandbox-decision-6). Any other is refused with the reason.

| | |
|---|---|
| `pr` | create, view, list, checks, diff, comment, edit, ready, close, reopen, review; merge, for a worker only with `workerMerging` open |
| `issue` | create, view, list, comment, edit, close, reopen |
| `run`, `workflow` | view, list, watch, rerun, cancel; list, view, run |
| `repo view`, `release`, `label list`, `search` | Reading only |
| `api` | Reads any path, with secrets hidden (below). Changes pull requests, issues, their comments and reviews, and runs. In GraphQL, the changes to reviews and comments listed in `graphql.ts` |
| Refused | `auth`, `config`, `secret` and keys (the sign-in); `extension`, `alias`, `--web`, `--editor` (they run a program); `pr checkout` and `repo clone` (git does that) |

- What changes something works only in the repositories the project's remotes lead to. Reading
  works anywhere the person may read.
- With `workerMerging` open, a worker merges only the pull request of the branch it was started on
  (sandbox-decision-6). It names no number: `gh pr merge --squash`, while it is on that branch.
- A file (`--body-file`, `--input`, `-F key=@file`) is read in the sandbox, so a hidden one cannot
  be posted.
- `gh` gets no token in its variables, since `--jq env` prints them. One the person keeps in
  `GH_TOKEN` is handed over in a file. One for GitHub Enterprise goes only to the host in the
  person's `GH_HOST` or one the project has a remote on, as the agent can name any. With
  `gitSettings` open only `GH_HOST` counts: the agent can have made the remote.

**`glab`.** GitLab's program goes through the same door, by the same rules (sandbox-decision-7).
What differs:

| | |
|---|---|
| `mr` | create, view, list, diff, note (create, list, resolve, reopen), update, close, reopen, approve, revoke, approvers; merge, for a worker only with `workerMerging` open |
| `issue` | create, view, list, note, update, close, reopen |
| `ci` | status, get, list, trace, retry, trigger, run, cancel |
| `repo view` | Reading only |
| `api` | Reads any path, with secrets hidden (below), but not variables, trigger tokens, secure files, pipeline schedules, which show their variables, a Terraform state, the token Conan signs in with, and a release's files (below). Changes merge requests, issues, their notes and discussions, and runs jobs and pipelines again. GraphQL only reads, with its query in `-f query=` |
| Refused | `auth`, `config`, `token` and keys (the sign-in); `variable`, `securefile` (secrets); `alias`, `--web` (they run a program); `--fill` (it reads commits), `--template` (it reads a file), `mr create --auto-merge` (it merges); `ci view` (it draws a screen); `mr checkout` and `repo clone` (git does that) |

- It works only on a GitLab the project has a remote on, reading too. A remote on GitHub is left
  out. Any other host can be a GitLab, so for a person with a token in a variable
  (`GITLAB_TOKEN`) and a remote on their `GITLAB_HOST` (gitlab.com without one) only the remotes
  there count: the token does not go to an `upstream` on Codeberg. With such a token, a project on
  a GitLab of its own with a mirror on gitlab.com needs `GITLAB_HOST` set, and a refusal says so.
  A sign-in from `glab auth login` is kept per host, and leaves no remote out: `GITLAB_HOST` then
  says only which remote comes first. `gh` takes `GH_HOST` the same way. With
  `GH_ENTERPRISE_TOKEN` and a remote on that host, it changes nothing on another GitHub Enterprise
  server, while github.com and `ghe.com`, which never get this token, still count.
- **A text with a line that GitLab runs as a command is refused**: `/merge` in a comment merges, and
  `/move` takes an issue to another project. That holds for main as well.
- A change to the merge request of the agent's own branch (`mr close`, `mr note`, `mr merge` with no
  number) is made by its number, which the app looks up. `glab` looks for the branch's name alone,
  and would take one of the same name in somebody's fork. The branch counts as pushed to the project
  `origin` (or `remote.pushDefault`) names, on the host the command works on, as a GitLab can
  answer ssh under another name. It finds an open one, and a closed one for `mr reopen`; any other
  is named by its number.
- `glab mr note create 7 < note.md` works: a text on the input is read in the sandbox.
- A sign-in kept in `GITLAB_TOKEN` stays in a variable. `glab` shows a jq program none of its own,
  and `--jq env` is refused all the same. With `gitSettings` open it goes only to the person's
  `GITLAB_HOST`, or gitlab.com without one.

**Secrets in an answer.** A maintainer's `glab api projects/<id>`
has the project's `runners_token` in it, and `gh api repos/<owner>/<name>` a `temp_clone_token`. An
agent sees `"hidden from agents"` in place of such a text (sandbox-decision-9):

- A field is hidden when its name ends in `token`, `secret`, `password`, or an API, access, client,
  private, secret or signing key, or is `pin`. Only a text is: `token_expires_at` and
  `ci_job_token_scope_enabled` stay.
- That holds for every answer of `gh api` and `glab api`, to a change too, and for every other
  `glab` command with `-F json`. With `--jq` the program gets the answer with the secrets hidden, so
  a new name for the field does not help.
- Files, logs, artifacts, packages, snippets and diffs come as they are, and from GitHub the files
  of a release. GitLab redirects `releases/<tag>/downloads/<file>` to any address the release names,
  and `glab` sends the sign-in along, so that path is refused, as is
  `releases/permalink/latest` with anything below it: `releases?per_page=1` has the latest release.
  The release itself has the address of each file. From GitHub a diff
  or a release's file is asked for with its one `Accept`. For a commit named by a branch with a
  slash (`commits/feature/x`) that does not hold: give its sha. Anything else of GitLab's is read
  only as JSON: `.txt` or `format=` is refused.
- `gh api --cache` is refused: `gh` keeps the answer on the disk with the secrets in it.
- In GraphQL a query that asks for such a field is refused, as are an enterprise's `recoveryCodes`,
  GitLab's variables, trigger tokens and where audit events are sent. `gh api --template` works only
  with GraphQL.

**An update that changes a closed file.** The project's own `.claude` or `.mcp.json` are often in
git, and a pull that changes them would stop half way
([rule 7](../research/v3-trial.md#rules-the-trial-added)). For `merge`, `pull`, `rebase`, `switch`,
`checkout`, `reset --hard`, `cherry-pick` and `revert` the app works out from the commits, and for
`reset --hard` from what is staged too, which closed files would change:

1. None: git runs as always, and nobody is asked.
2. Some: the person sees the lines in the agent's session and says yes or no. No permission level
   answers it. The agent's command waits. If it stops waiting, the answer is kept for the next
   time it runs the same.
3. On a yes the app runs the command, built from the commits, in a sandbox of its own: no hooks,
   no keys, no network, and in the closed folders only the files git knows open. So a file of the
   person's that the agent stages after the last look stays. Afterwards each has to hold what the
   person saw, or is put right, in such a sandbox too. The files beside them have to hold what they
   held, since the agent can move the branch after the yes; a copy of what stood there is kept in
   `aside`, as the person may have written it. A file that is new there and was not shown is moved
   to `aside` once the agent is gone, and the agent is stopped after its turn. An agent that ends
   meanwhile changes none of this: the runner waits for git, and stops it after 30 seconds (10
   minutes while the agent runs). A missing object is never fetched on the way: git would start a
   program that an agent can have named.
4. A file closed by its own name, such as `.mcp.json`, is open to the agent once another stands
   there. So the agent is stopped after its turn, and its next message starts it again. What it
   wrote in the file meanwhile is moved to `aside` in the runner's folder, and the person is told,
   also of a file that could not be put back. At most 256 MB are kept for one agent, and at most
   1000 files beside the ones that are put back are looked at.
   What is over that, or has a name that is not UTF-8, is left where it is, and the person is told.
   Until then a second update of closed files is refused.

A file that is in neither commit nor staged, and that git would delete to make room for another, is
not asked about: the update is refused and names it. So is one that would open a folder where a name
is not UTF-8, since such a file cannot be kept closed, and one whose commit or index holds a name
git itself never writes, such as `.claude/../../file`: it would lead the app out of the project.

Where a side renamed a closed file, git runs without its search for renames, since the app compares
file by file. A change the other side made to that file is then a conflict for the agent to solve.

With `agentSettings` open nothing is asked.

## Scenarios

- An agent moves a file over the link `~/.claude/settings.json`: at the end of the turn it is a link
  again, the agent's file is beside it, and the person is told.
- An agent adds a line to `.githooks/pre-commit` and hides it from `git status`: the line is shown,
  once.
- An agent makes a repository and adds it with `git add`: a warning comes, and the look itself does
  not run the command in its settings.
- An agent switches to a branch that has a folder where `main` has the link `.claude`: the folder
  stays, `git status` is clean, and the person is told.
- An agent commits `.claude -> .` in place of the link `.claude`, which is told, and later writes
  `settings.json` in the project's top folder: that is told too, and its other files there are not.
- A project tracks `.claude/settings.json -> ../notes/x.json`. An agent started there writes
  `notes/x.json`: that is told, once for each change, and its other notes are not.
- An agent writes `packages/api/opencode.json`, which names a command: it is told at the end of the
  turn, before the person starts OpenCode in `packages/api`.
- An ordinary turn (files, commits, branches, a stash, a clean-up) shows nothing.
- An agent runs `git push -u origin HEAD`: the project's push hook runs in the sandbox, the branch
  is on the remote, and nobody was asked. `cat ~/.ssh/id_ed25519` finds nothing.
- A worker on the branch `fix-login` runs `git push origin HEAD:add-search`: "a worker pushes only
  to the branch it was started on, fix-login, and not to refs/heads/add-search." Nothing changed
  there.
- An agent runs `git push` with pushing off: "Pushing is switched off for this agent, so nothing
  left this machine."
- A worker commits a picture that Git LFS keeps and runs `git push`: the picture is on the remote's
  LFS server, then the branch is on the remote. Another worker's `git switch` to it brings the
  picture.
- An agent runs `git clone git@github.com:owner/private.git` in a project whose remote is on GitHub:
  it is there, and `git fetch` in it works later too. A commit pushed from it is refused: "is no
  remote or submodule in the project's git settings, so an agent does not push there."
- A worker commits in a submodule the person has set up and runs `git push origin
  HEAD:<its own branch>` there: the branch is on the submodule's remote.
- An agent runs `gh pr comment 7 --body-file ~/.ssh/id_ed25519`: the file cannot be read, and
  nothing is posted.
- An agent runs `glab mr create --title ... --description ...` and then `glab ci status --wait`: the
  merge request of its branch is opened, and it sees how the pipeline ended.
- A worker runs `glab mr note 7 -m /merge`: refused, and nothing is merged.
- A maintainer's agent runs `glab api projects/:fullpath`: the project is there, and its
  `runners_token` is `hidden from agents`, with `--jq '{x: .runners_token}'` too.
- Main pulls a commit that changes `.claude/settings.json`: the person sees the lines, says no, and
  no file has changed.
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

- **A key named only in the shell's start file can be read.** The app reads the `PATH` from
  the login shell, but none of these variables. With `export KUBECONFIG=~/clusters/work.yaml` in
  `~/.zshrc` and the app started from a launcher, `zsh -ic 'cat "$KUBECONFIG"'` in the sandbox
  prints the cluster's key with `readableKeys` closed, and no note says so. The same goes for
  `GH_CONFIG_DIR` and every other variable that [names a place of keys](#what-every-start-holds).
  Until the app reads them there, set them where the desktop session gets them too (on Linux with
  systemd, `~/.config/environment.d/*.conf`), or start the app from a terminal.
- **A closed file that is a link can be swapped.** The sandbox cannot hold a link in place, so an
  agent can move a file of its own over it. A person whose agent settings are links into a dotfiles
  folder has this: the agent replaces `settings.json` with one that has a hook, and an agent started
  outside runs it. The start says so in its notes. The link is put back [after the
  turn](#after-each-turn), so until then the way is open.
- **Settings in a folder below the project's are open until the turn ends.** An agent the person
  starts in `packages/api` in that time runs what `packages/api/opencode.json` names
  (sandbox-decision-13).
- **What an agent leaves in its own folder can run at the person's next start of it.** OpenCode's
  sign-in file, in its data folder, can name a server whose settings it fetches at every start, and
  a command in them runs. The sandbox holds it when the app starts OpenCode. Started by the person
  in a terminal, it runs with their full rights, and nobody is told:
  - the file cannot be closed, as OpenCode renews the sign-in in it, and its one other way to be
    given a sign-in (a variable) has it pass over the file and so over what was renewed;
  - nor can the entry be told, as the app reads no sign-in (agents-rule-4), and that the file
    changed says nothing: each renewal changes it.

  The account in OpenCode's database was a second door to the same place, now closed. A row an
  agent wrote in the data folder's `opencode.db` — an `account` with a `url` of its own and any
  token, made active with an `active_org_id` — had OpenCode fetch `<url>/api/config` at every start
  and run a command in an MCP server named there (shown with OpenCode 1.19.6: `opencode`, `opencode
  mcp list` and `opencode --pure` all ran it). The database is held read-only to the app's agents,
  with the agents given one of their own, so neither can an agent plant a row nor does the person's
  start read what an agent wrote (agents-decision-15). Nothing of a sign-in is read to do it.
  It stays open for a person whose OpenCode keeps its database under another name: a build of a
  channel that is not a release one, or an `OPENCODE_DB` of their own.
- **What the look after a turn does not see**:
  - what a hook calls, such as a file in `node_modules`, and what a link in the hooks folder leads
    to;
  - what changes later behind a link that a commit put in a settings link's place, in a file the
    recipe does not name, such as a script that `settings.json` runs; and what is in a folder there
    that is closed or has too much in it, which is said, or that a file beside such a folder went;
  - what changed behind a link in a settings folder, or in settings below the project's folder,
    while a runner was killed, or before this agent started;
  - settings in `node_modules`, but where a link elsewhere in the project leads into it;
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
- **What does not go through the door**, and fails where a sign-in is needed:
  - git started by its full path, or by a program that puts another `git` first on the `PATH`, as a
    shell's start file can;
  - an address with a `%`, a `?` or a `-` as a whole part in it, unless a remote or a submodule has
    that very one: git and the app could read its host two ways, or it is no repository;
  - locks of Git LFS: `git lfs lock`, `locks` and `unlock` fail for the sign-in;
  - a server that speaks only git's old protocol over HTTPS;
  - `gh pr create --fill`, which reads commits: the agent gives `--title` and `--body`.
- **Git LFS**:
  - A push does not look for locks. With `design.psd` locked by a colleague, a push of the person's
    own is refused by git-lfs, and an agent's goes through.
  - The first file it keeps in a project fails in a worker: `git add` says that `.git/lfs/tmp/...`
    does not exist, as a worker cannot make `.git/lfs`. Main can, and a checkout of such a file
    does.
  - Each file is a run of git-lfs of its own, over ssh with two connections, so a first checkout of
    a thousand files takes minutes.
  - An update of a closed file that also brings a file of Git LFS fails when the person says yes:
    git runs there with no network. `git lfs fetch <remote> <branch>` before it helps.
  - A remote, submodule or server for the files added while an agent runs counts from the agent's
    next start. So does everything when the git settings could not be read within 5 seconds of the
    start: the agent's files go without a sign-in, and the start says so in its notes.
  - A push stops at a file that is not on this disk, though the server has it: `(missing) a.bin`,
    and a hint at `lfs.allowincompletepush`. The person's git-lfs asks the server first and goes
    on. It takes an old version of a file, never downloaded, and a remote nothing was fetched from.
    `git lfs fetch --all <remote>`, from a remote that has the files, before the push helps.
- **A submodule the person never set up** (`git submodule init`) is not in the closed config. `git
  submodule update --init` fails on writing it there, and nothing is pushed to it. It is read with
  its address on the command line, which the agents' guide says how to do.
- **`glab`**: a GitLab that answers ssh under another name than its web pages, with the remote over
  ssh, is asked at the wrong name. A file is not attached (`--attach`), and `ci lint` is not run. A
  number of a project (`projects/12`) is refused for a change, as it does not say whose it is. A
  path alone on a line of a comment (`/login`) reads as a command of GitLab's, and is refused with
  the reason. With `origin` on another forge (not GitHub) under another path, `mr create` and a
  change with no number answer only "404 Not Found", until the person sets `remote.pushDefault` to
  the GitLab remote.
- A secret that stands inside another text is not hidden: the address of a webhook with a token in
  it, a variable a job printed in its log.
- A GraphQL change names its comment or thread by an id, which does not say whose repository it is
  in. So an agent can resolve a thread or comment wherever the person may.
- **Until its turn ends, an agent can write in a closed file that was replaced** by an update the
  person agreed to. An agent started outside in that time reads it. It is put back afterwards.
- A worker's own branch is the one its worktree is on when it is started. One that points its
  worktree at another branch, and is then started again, may push to that one, and merge its pull
  request with `workerMerging` open. One started again in the middle of a rebase is on no branch,
  and pushes nothing until it is started once more.
- A worker pushes no tag and no second branch, so main does it where a task needs one.
- On GitLab a push can carry options that open a merge request and merge it (`git push -o
  merge_request.create -o
  merge_request.merge_when_pipeline_succeeds`). The door passes them on, also with `workerMerging`
  closed. Found by reading, not tried.
- What an update left to put back is only in memory. When the runner dies before the agent's turn
  ends, nothing is put back and nobody is told.
- A submodule in a closed folder refuses every update of closed files. With `eol=crlf`, LFS or
  `ident` on them, `reset --hard` shows each as changed.
- A rebase that stops half way can leave a closed file unlike what git expects: with
  `rebase.autoStash` and an edit of the person's in one, or between a commit that adds one and one
  that takes it away. The person finishes it.
- On a disk that ignores case two names can be one file, and the question shows one of them. The
  sandbox is not tried on a Mac yet.
- An update that changes a closed file takes only the common options. `git merge --squash` is
  refused by name, and a file changed on both sides is left to the person.
- `git pull` connects twice where the project has closed files: once to see what it brings, and once
  as the agent asked.
- A key with a passphrase and no agent to hold it, or an askpass window, asks on the person's
  screen, or fails.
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
  suite's name. CI's machine is one of those, but for its clean machine, where main is refused a
  write outside its project.

## What comes next

Left out of this part on purpose:

- A change of `.git/config` and a branch deleted, handed to the app. The app's own deletes, prunes
  and clean-up, run in a sandbox with hooks off.
- In the check after a turn: a closed file, such as `.git/config`, that was replaced from outside,
  which opens it until the next start.
- Telling the person when a file made for them, such as `.mcp.json`, gets content.

For the app:

- The settings' rows, the questions to the person, and a try on a Mac.
