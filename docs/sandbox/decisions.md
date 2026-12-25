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
