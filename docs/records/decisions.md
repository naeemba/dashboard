# Records: decisions

Settled questions. Read the entry before arguing with one.

## records-decision-1: Node's own SQLite, on a write-ahead log

`node:sqlite`, so no dependency and no native module to rebuild for each
Electron. Checked on 2026-12-25 in Electron 45.5.0, the version `package.json`
holds, by running its binary: Node 24.22.3 with SQLite 3.54.1, there without a
flag, and it prints no warning. Node 22, which CI runs the tests and the build
on, has it without a flag too and prints `ExperimentalWarning: SQLite is an
experimental feature`. Node's types mark the module experimental, so an Electron
bump reads its changelog for `node:sqlite` as well.

`vite.main.config.ts` names `node:sqlite` as external: Node 22's list of
builtins leaves out the names that exist only with the `node:` prefix, and the
build takes its externals from that list.

The file is on a write-ahead log (`journal_mode = WAL`) with SQLite's default
flush at each commit: one commit took 8 ms on the machine this was written on,
on main's thread, the same trade `replaceFile` makes. The lock is exclusive for
the whole run. That is what makes "only the app opens it" true rather than
asked for; the cost is that `sqlite3 ~/.dashboard/dashboard.sqlite` in a
terminal is refused while the app runs.

## records-decision-2: The file is in ~/.dashboard for one userData folder only

The plan says one file per computer, in `~/.dashboard`. A second copy of the app
shares that home, so the home cannot tell them apart; the userData folder can,
as it does for the single-instance lock and the port leases. The installed app's
userData gets `~/.dashboard`, any other gets the file inside itself.

By the folder, not by the `--user-data-dir` flag: a pane's command starts the
installed app with that flag, naming the installed app's own folder.

`XDG_CONFIG_HOME` is left out when working out which folder is the installed
app's. Read as the app reads it, two copies with one home and a config folder
each would both count as installed: they hold two locks, so both run, and the
second would find the file locked. The cost: someone who always sets it to
another folder has the file in their userData and not in `~/.dashboard`.

`pnpm start` with no `--user-data-dir` is the installed app's userData, so it
opens the person's own records, as it opens their `session.json`. A branch with
a new layout step run that way moves the file on, and the installed app refuses
it from then on: run it on a copy.

## records-decision-3: Records that cannot be opened stop the launch

A file from a newer app, a step that fails, a folder that cannot be written: the
app shows a box naming the file and exits, as it does for the worktree record
(errors-decision-2) and for the same reason.

Opening without records was considered. It is harmless while they hold only
events. Once they hold the layout and the queue, an app that opened without them
would show no projects, and end the kept shells no page took back. The answer is
settled here, before anything leans on the other one.

`openRecords` throws and nothing in `main.ts` catches it: the failure reporter
already answers a failure before the first window with a box and an exit
(errors-decision-3).

A damaged file is the exception, because waiting mends nothing: it is put aside
and the app opens.

## records-decision-4: One copy per layout, made by SQLite

The copy is named for the layout it holds, not for the moment. Named for the
moment, a step that fails would leave one more copy at every try, and the third
would push out the last copy of an older layout.

`VACUUM INTO` writes it, not a file copy: after a crash the last writes are in
the log beside the file, and a copy of the file alone is without them. It goes
under a `.tmp` name first, so a full disk leaves no half copy under the real one.
If the copy cannot be made, the layout does not change.
