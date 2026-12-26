# Sandbox: decisions

Settled questions. Read the entry before re-litigating it.

## sandbox-decision-1: The library sits behind one file, in a thread for each program

2026-12-25. `@anthropic-ai/sandbox-runtime` makes the sandbox, at an exact version, and only
`sandbox-runtime-worker.mts` imports it. Everything else speaks in our own lists of paths and hosts,
so another library means another worker.

It runs in a thread for each program, because it keeps one network policy for each loaded copy of
itself: two agents with different lists of sites would share the last one. The thread stays while
the program runs, since the proxy is in it. It costs about 20 MB. Programs on the machine's own
network (sandbox-decision-2) need no policy and could share one thread; worth doing if many agents
at once make the memory show.

Each thread has a temporary folder of its own. The library names its proxy's socket after the
process and a count that begins again in each thread, so two agents started together failed with
`EADDRINUSE`.

An update of the library is tried with the real starts on a Linux with bubblewrap, as CI skips them.
Two things used here are not in its documentation: leaving out `allowedDomains` keeps the machine's
network, though its type asks for the list, and the environment variable that names the program's
temporary folder.

## sandbox-decision-2: Servers on this machine are reached over the machine's own network

2026-12-25. The library gives a program a network of its own and refuses this machine's servers by
design. Three ways to open them were tried with a web server, a server with a protocol of its own as
a database has, and a server started inside. Library 0.0.84:

| Way | The agent reaches the person's | The person reaches the agent's |
|---|---|---|
| The library's allowed list | Only a program made to use the proxy for them: curl, Node's `fetch` and a database client fail | No |
| The list, with a relay for each port and direction | Each port known before the start; `fetch` still needs a variable | Each port known before the start |
| The machine's own network, with no list | Every program, every port | Every port |

The third won. A development server picks a port when it starts, and nobody knows it before.

It goes through the library too, not around it with bubblewrap alone: the library adds no network
of its own when it is given no list, and its file rules stay. They hold the folders above a closed
path in place, which plain bubblewrap does not: there an agent renames the folder and makes a new
one.

What it costs:

- No list of sites can be held on the machine's network. So it is used only while the internet is
  open too. With either limited, the program goes behind the proxy, and with a list of sites and
  local servers open a note says what does not work.
- Every server on this machine and in its containers is open, not those of one project.
- Abstract Unix sockets are open too, as they belong to the network and not to a folder.

## sandbox-decision-3: What an agent installs itself is copied from the store, not linked

2026-12-25. The plan said agents install from the person's own store with pnpm's normal links, and
accepted that an edit in one `node_modules` then changes other projects. Tried with a store another
project was linked to: the install works, and pnpm copies. Each open folder is a mount of its own,
and a hard link cannot cross one, even on one disk.

This stands only for packages an agent installs itself. The app installs a new worktree's packages
outside the sandbox, as it does today, with normal links, so a worktree does not cost a full copy.

- Better than the plan: an edit in what an agent installed stays in its worktree. Packages the app
  installed are linked, so an edit in one of those still reaches the store and other projects.
- Worse: what an agent installs takes its whole size on the disk. Only an agent that installs
  everything again pays for all of it, 759 MB for this project. A file system that shares
  copied blocks (btrfs, xfs) may take less; not tried.

Opening one folder above both the store and the worktrees might bring the links back, but it opens
every project in it.

## sandbox-decision-4: What was last shown is a file of the runner's, not a row in the database

2026-12-25. The look after a turn compares with what the person was last shown. The plan keeps that
in the app's records, which agents cannot write. Two places are that: the database, and the runner's
folder in the app's own data, where the closed paths are noted already.

It is the runner's folder. A turn ends with the app closed as well, and a swapped settings link has
to be put back then: the person may start their agent in a terminal before they open the app. Only
the app writes the database, since an older runner must not write in a layout that just changed
(agents-decision-5). A copy handed to each start would be old as soon as a second agent runs in the
project, and the person would be shown one change twice.

What was found is in the database all the same. It goes there with the session's other lines, and
`last-shown.json` is changed only after the line is written. A crash between the two shows a thing
twice and never loses one. That is so for hooks, submodules and links that are left. A swapped link
is put back, and a planted one removed, before the line is written: with a full disk, or a runner
killed right then, the harm is undone and nobody is told.

## sandbox-decision-5: Only git's connection is made outside, and the agent's own git pushes

2026-12-25. The plan was that the app runs the project's push hook in the sandbox and then a push of
its own outside, built from the branch, the remote and known options. Looked at closely, that push
is a second one: the app would have to know every option, run the hook with the input git gives it,
and print what git would have printed. An option it does not know is refused or, worse, lost.

git has a place for this: it starts a helper of ours in place of ssh or its HTTPS part (how it is
told to is sandbox-decision-10; at first it was `remote.<name>.vcs`). So the agent's git runs in the
sandbox as ever, hook and all, and the helper hands only the connection to the app. The words that
go out are `git-receive-pack` and a path the app took from the closed config. It keeps what the card
asked: hooks stay in the sandbox, none runs outside, and nothing of the agent's command line gets
there.

It also gives what the plan left out. Fetching from a private repository needs the same hidden
sign-in, and `git fetch` is as common in the logs of this project's workers as a push.

The price is two dependencies: the way git speaks to a helper, which it documents
(`gitremote-helpers`), and `stateless-connect` for HTTPS, which it calls its own business. An update
of git that changes it fails `door-push.test.ts`.

## sandbox-decision-6: `gh` runs from a list of commands and options, and a worker does not merge at first

2026-12-25. `gh` runs outside with the person's sign-in, so a command nobody thought of is a way
out: `--body-file ~/.ssh/id_ed25519` posts a key, `gh auth token` prints the sign-in, `--jq env`
prints a token kept in a variable, an alias runs a program. A list of what is refused misses the
next one. So what is allowed is listed, taken from what this project's workers ran in their logs:
`gh api` for review threads first, then `pr view`, `list`, `comment` and `checks`.

Reading works everywhere, as agents look at other projects' issues. Changing works only in the
project's own remotes: an agent that read something harmful cannot post in another project of the
person's. `gh api` could do all that is refused elsewhere, so its changes have a list as well.

A worker does not merge at first. Main does, in this app's way of working, and nothing in the
workers' logs needs it. Every limit has a switch, so this one has `workerMerging`: open, a worker
merges the pull request of its own branch. The app reads that branch before the agent runs, since
the one it is on later is only its word. A number is refused, as it does not say whose it is.

## sandbox-decision-7: `glab` shares gh's door, works only on the project's own GitLab, and sends no line GitLab runs

2026-12-25. `glab` runs by a list as `gh` does (sandbox-decision-6), taken from what agents ran in
the person's logs: `glab api` first, then `ci status --wait`, `mr list`, `mr note`, `mr diff` and
`mr create`. How words are read, who may merge and the run outside are one code for both. The lists
are apart: their flags differ, and one letter means other things (`-F` is a file for `gh pr create`
and the format for `glab mr view`).

Three things are stricter than for `gh`:

- **Only a GitLab the project has a remote on, reading too.** The person's `GITLAB_TOKEN` goes to
  whatever host a command names, and there is no one GitLab as there is one github.com. An agent
  that reads something on another GitLab does it without the sign-in. A host's name does not say
  that it is a GitLab, so with a token in a variable a remote on the host the person names rules
  out the others.
- **No line that GitLab runs as a command.** `/merge` in a comment merges with `workerMerging`
  closed. A list of the bad ones was the other way, and it misses the next one GitLab adds. The
  price is a path alone on a line, which is refused too.
- **No change through GraphQL, and no new merge request through `glab api`.** Its body can name
  another project as the target, and `glab mr create` does it with the project looked at first.

`glab` is given the project, the branch and the source project each time. Left to find the source
project from the remotes, version 1.139 crashed.

The sign-in stays in a variable, unlike for `gh`: in a file of its own `glab` would lose the
person's other settings, a certificate or a server without HTTPS. Tried with 1.139: `--jq env`
prints nothing.

## sandbox-decision-8: What a link in a settings folder leads to is told, not closed, and compared with the start

2026-12-25. A project can track `.claude/settings.json -> ../notes/x.json`. The folder is closed,
and `notes/x.json` is not. It could be closed too, as the end of a link in the folder's own place
is. But such a link often leads to ordinary work: skills that a project keeps in a folder of its own
and links into `.claude`. Closed, an agent asked to edit a skill is refused, and git stops at each
branch that changes one. A file that is not there yet cannot be closed either. So a change is told,
as with hooks.

The price: until the turn ends the person may start an agent outside the sandbox that reads it.

It is compared with what was there when this agent started, and not with `last-shown.json` as
sandbox-decision-4 has it for hooks. What is looked at depends on what the agent may write: a
read-only agent, or one of another recipe, looks at less in the same folder, and would tell all the
rest as gone. So two agents that run in one folder each tell a change, and one made right before the
runner was killed is not told.

## sandbox-decision-9: A secret in a forge's answer is hidden by the name of its field, and the path is not refused

2026-12-25. A maintainer's `glab api projects/<id>` answers with `runners_token`. With it an agent
registers a runner, and a job on that runner has the project's CI secrets. Reading a project is
everyday work, so the text is taken out and the rest stays.

The names come from walking every GET in GitLab's OpenAPI file and GitHub's REST description. A
list of paths was the other way: `runners_token` alone stands in nine answers, `temp_clone_token` in
92, inside pull requests and events too. Names also cover `invite_token`, the support PIN, the
secret a GitHub scan found and 17 settings of a GitLab instance. Two answers are a secret as a
whole, with no field to go by: a Terraform state and Conan's `users/authenticate`. Those paths are
refused.

- **`--jq` runs inside `gh` and `glab`**, which can rename a field or encode it before the app sees
  it. Agents use it with `gh api` all the time, so it is not refused. The app puts the same rule
  before the agent's program: `<rule> | (<program>)`. `|` binds the least in jq, so no program gets
  at what stands before it. Tried with `gh` 2.107 and `glab` 1.139 against a stand-in forge.
- **What a jq program prints is not looked at again.** `--jq .body` prints a comment, and one with
  `"token": "x"` in an example would come out changed. For the same reason files and logs are left
  alone.
- **A GitLab release's file is refused, not hidden.** GitLab answers with a redirect to the address
  in the release, which a CI job can set. Tried with `glab` 1.139: it sent the token to another
  host, and printed the CI variables, whose `value` no name gives away.
  `permalink/latest` is refused whole. Up to 18.3 GitLab puts the latest release's tag into that
  redirect unescaped, so a tag `r%65l/downloads/x` leads to the file of the release `rel`. What is
  asked below it is decoded once more, so `%2564ownloads` leads there too.
- **`gh api --template` is refused** outside GraphQL: nothing can be put before it. The person's
  logs have it 13 times, and `--jq` more than 15,000.
- **In GraphQL the query is refused**, as an alias (`x: runnersToken`) is part of the query.
  So is one with a carriage return alone: the forges read on in a comment where GraphQL ends it, and
  so read a field that the app takes for a string.
- **A GitHub answer is taken for a diff only by an exact `Accept`.** To `vnd.github.DIFF`, and to
  `commits/<sha>/pulls` whatever the header, GitHub answered JSON, which has tokens in it.

The text is replaced and the field stays, so an agent reads why it has no token and does not look
for another way.

## sandbox-decision-10: An agent reads any repository beside the project's, pushes only to the closed config's, and the way in is the environment

2026-12-26. The door knew only the addresses of the project's remotes, so a private clone and a
submodule failed for the sign-in.

**Reading is by server.** `gh api` already reads whatever the person may read, so a clone shows an
agent nothing new. The other way was to ask the person for each repository; the card rules that out.
A server is a name with a port and, for ssh, a user. A port alone is another program there, which an
agent may have started itself when the project's remote is on this machine.

**Pushing is by address**, and stays so. By server, an agent that read something harmful could push
to any other project of the person's (sandbox-decision-6). A submodule's address counts only from
the project's own config: `.gitmodules` and the submodule's config are files an agent writes.

**The way in is the environment**: `GIT_SSH_COMMAND` and `GIT_EXEC_PATH`, set by the `git` on the
agent's `PATH`. Three others were looked at:

- `remote.<name>.vcs`, as it was: it goes by a remote's name, and a clone has none yet. Given with
  `-c` it would reach a submodule's `origin` as well, also one on another forge, where git has to go
  by itself.
- `url.dashboard::<address>.insteadOf`: it loses to a person's own rule of the same length, such as
  the common one from `https://github.com/` to `git@github.com:`, and git then prints
  `dashboard::https://...` for a remote.
- `git clone -c`: the setting stays in the new clone, and the person's own `git fetch` there fails.

What it costs: a folder of about 190 links for each agent, and that the agent's git is the one the
app finds for itself, never one in a folder an agent may write.

## sandbox-decision-11: A worker pushes only to the branch it was started on, and the app reads the references git sends

2026-12-26. With pushing open a worker could push to any branch. Pushed to the branch of a card that
no agent in the sandbox worked on, its commits were reviewed by the app without anybody's yes, which
runs them with the person's rights (workers-decision-26). Pushed to main, they were merged.

The other way was to hold back the review: record who pushed to which branch, and ask before each
use of one. Everything that takes a branch for the person's would have to ask, also what is built
later. One place refuses the push instead, as `workerMerging` limits a merge to the same branch
(sandbox-decision-6).

- **Checked on the connection, not on the command.** An agent can speak to the socket without our
  `git`. Over HTTPS git names each reference in a line of its own. Over SSH they stand in the first
  packets of the push, before the objects, so the app reads those and passes on only whole ones of
  the form git writes. The server acts after the last of them, so nothing is half done.
- **A signed push over SSH is refused.** Its references stand in another form, which would be a
  second one to read right. Over HTTPS it never worked.
- **In a submodule the same name counts.** It can be a project with cards of its own.
- **No tag.** It is nobody's branch, but it often starts a release.
- **No switch of its own.** It is a part of what `pushing` opens. Main pushes anywhere, and with the
  sandbox off nothing here holds.

## sandbox-decision-12: The agent's git-lfs asks the app for each file by its hash, through git-lfs's own setting for a transfer program

2026-12-26. Git LFS speaks HTTP of its own and never asks git for a connection, so the helpers of
sandbox-decision-10 did not see it: a push with one file of it failed for the hidden sign-in, and a
clone stopped at the first.

git-lfs has a setting for this, `lfs.<server>.standalonetransferagent`: it then contacts no server,
and hands each file to a program, named by its hash. So the hook, a checkout and every `git lfs`
command work as they are. Two others were looked at:

- **The `git` on the agent's `PATH` sends `git lfs push` and `fetch` out.** Most files go and come
  in the push hook and the checkout filter, which git starts by itself.
- **The app passes git-lfs's HTTP on.** It would have to add the person's sign-in itself, and to
  know which addresses a server's answer may send it to. git-lfs outside does both.

- **For the servers the app reaches, and no other.** With the setting for all, a public repository
  elsewhere and a remote in a folder would stop working, and git-lfs's own program for those would
  have to be started again by hand.
- **A checkout's `smudge` outside, not `fetch`.** `git lfs fetch` takes commits. The app would have
  to make one for each file.
- **The hash is checked before a file goes out.** It is the name a colleague's commit has for it.
- **Not held to a worker's branch.** A file of Git LFS is on no branch. Nobody sees it before a
  pushed commit names it, and that push is held.

What it costs: git-lfs looks for locks only where it speaks to a server itself, so a push from the
sandbox does not see them.

## sandbox-decision-13: Settings below the project's folder are told, not closed

2026-12-26. An agent the person starts in `packages/api` reads the settings there, and in the
folders above. With OpenCode 1.19.6 a command in `packages/api/opencode.json` ran at
`opencode mcp list` in `packages/api/src`. The sandbox closes such files at the project's top only.

Closing them was the other way. A file that is not there yet is closed by making it first, and here
that would be each name of each recipe in each folder. Closing only those that are there refuses an
agent that is asked to edit a package's skill, stops git at a branch that changes one, and holds
nothing: the agent writes another file, in the folder beside it. So a change is told after the turn,
as behind a link (sandbox-decision-8), with the same price: until the turn ends it can be read.

- **Compared with this agent's start**, for the reason in sandbox-decision-8.
- **The disk is walked, and git is not asked.** An agent writes what git answers from, `.gitignore`
  for one.
- **Files a commit brought are told too**, after a pull for one: an agent can have made it.
- **`node_modules` is passed over.** Packages come with settings of their own, each install would be
  told, and nobody starts an agent there.
