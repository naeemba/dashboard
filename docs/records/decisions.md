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

The file is on a write-ahead log (`journal_mode = WAL`) with `synchronous =
NORMAL`, so a commit does not wait for the disk: with SQLite's default flush one
took 8 ms on main's thread. A power cut can lose the last records and damages
nothing, which the person accepted. Two records are flushed at once
(`flushRecords`), since losing them costs more than the last records: an ended
session's, before the spool they were copied from is deleted, and a project's
git folder, before its first agent starts.

The lock is exclusive for the whole run. That is what makes "only the app opens
it" true rather than asked for; the cost is that `sqlite3
~/.dashboard/dashboard.sqlite` in a terminal is refused while the app runs.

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
opens the person's own records. A branch with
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

`openRecords` throws and nothing in `core.ts` or `main.ts` catches it: the failure reporter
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

## records-decision-5: One table of JSON values, not a table per kind

What a restart brings back is one `state` table: a kind, a name, a value as
JSON. Each store already had a parser that takes any JSON and drops what it
cannot use, so the parser stayed and only the place it reads from changed.

A table per kind, with typed columns, was the other way. Nothing asks these
values a question SQL would answer: each is read whole at launch. Stage 2 gives
the queue, the sessions and the messages new shapes, so typed columns made now
would be a layout step to make and another to undo. A kind that gets such a
question takes its own table then.

A kind with many values keeps a row for each (a project, a session log), so a
change writes its row and not the whole: the token counts are 6 MB on one
machine.

## records-decision-6: 2.x's files are read in once, and left

All of them in one transaction, with a row in `imported_files` for each, the
missing and the damaged ones too. A later version can add a file to the list and
only that one is read.

The files are not deleted or renamed: 2.x reads them, and going back has to
work. Nor are they written: a second copy kept up to date is one that can
disagree.

- **A damaged file costs its own part**, and the bar says so. It is not read
  again when mended: by then the app has state of its own.
- **A write that fails stops the launch**, as records that will not open do
  (records-decision-3). Going on would open an empty window and save it. The
  transaction leaves nothing behind, so the next start does it all again.
- **Not after damaged records were replaced.** The files are from the day of the
  upgrade; months on, their queue would start work that was finished long ago.
  Nothing left says whether they were ever read in, so the bar says they were
  not this time.

## records-decision-7: `project list` asks the running app what is open

It read `session.json`, and no command can read the records: the app holds
their lock (records-decision-1). `list` asks the app and never starts it. With
the app closed nothing is marked open; it used to mark what was open at the last
save, which was not open either. An app of another build of the same major version answers it too
(workers-decision-4), and a reason the app gives for not answering is printed.

`init` needed the open projects only to find their folders, and `recents.json`
has every one: the 20 opened last, and any other still open when a project was
last opened.
