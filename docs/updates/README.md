# Updates

The app tells you a newer release is out and installs it from the UI, with no
rebuild. There is no website: the source is GitHub's releases of
`naeemba/dashboard`, public and read without a token.

## On screen

On launch and every six hours main reads the newest release. If its version is
newer than the running build's (the semver only: the `+<commit>` stamp is
ignored, so a local build of main ahead of the tag never nags), the status bar
says `Dashboard vX.Y.Z is out · Ctrl+Shift+G to update`. A check that fails
says nothing on screen; it is a `warn` line in the log.

Ctrl+Shift+G opens the update dialog and checks again as it opens, whatever the
settings row says. Its rows depend on where the update is:

- **Update** downloads this machine's file from the release into the app's data
  folder, checks its size against the one GitHub lists, and stages it beside
  the install. While it downloads the status bar says `Downloading Dashboard
  vX.Y.Z… 96 MB of 300 MB · quitting pauses it`, which a click or Escape does not
  clear (the Escape that closes this dialog would blank it). The status bar then
  says `Dashboard vX.Y.Z is ready`. A download that stopped partway carries on
  from where it was ([below](#a-download-that-stops-partway)). On Windows Squirrel
  says no figure and keeps nothing, so the line there ends `quitting now stops it`.
- **Restart to update** checks the staged build carries the release's version,
  then asks to quit. The swap and the relaunch run only once the quit question
  is answered Quit; Cancel leaves the install as it was, the next quit is just a
  quit, and the row is still there. An update restarts the app only when you
  pick this row; nothing restarts it on its own (updates-rule-1). On Linux the
  relaunch is a shell the app spawns, so `sudo` still works in its terminals
  afterwards (updates-rule-2).
- **What's new** shows the release's notes in the what's-new popup; Enter on a
  line opens the release page.
- **Replace the terminals on another version** is there while the terminals
  run on another version than the app. At launch the app replaces a pane host
  of another build by itself and starts every pane again (After a rebuild,
  below), so the row is there only when a shell outlived its kill and held the
  old host up. The first Enter asks, the second ends every terminal and running
  job, the kept shells of projects not open yet included, and starts this
  version's host; Enter in a pane starts its shell again. Until then the status
  bar says `Terminals run on another version, and new ones may fail ·
  Ctrl+Shift+G to replace them`: a new terminal starts in the old host, with
  its old code. Once its last shell ends the app replaces it by itself
  (panes-decision-3).

The arrows walk the rows, Enter picks one, Escape closes. A download that
failed, or a staged build that is not the release, is said on the dialog and on
the status bar, and the row is there to try again. A swap that fails at the
quit leaves the install as it was, logs why, and the app quits without
restarting.

### A download that stops partway

What came down stays in `updates/` in the app's data folder, as
`<size>-<the release file's name>`, until it is unpacked (updates-decision-4):

- A connection that drops is asked again for the rest by itself, as long as each
  try brings more. One that brings nothing fails, and says so on the dialog.
- A disk that fills up fails the download and deletes what came down, so the app
  has room for its own files again. The next Update starts from zero.
- After a drop, a quit or a restart of the app, picking Update carries on
  from the bytes on disk. Nothing downloads until you pick it.
- It starts from zero when GitHub answers with the whole file, or when the file
  is another size or version than the one held. An answer whose stated length is
  not the listed size, as a proxy's own page is, is refused and what is held stays.
- Each download first deletes every other file in the folder: other versions, and
  the partial files older builds left under the release file's own name.

### After a rebuild

`scripts/rebuild.sh` or `scripts/release.sh` renames a new build into place
and the running app goes on with the build before it (updates-decision-2). The
script's last lines tell the agent that ran it to ask you whether to restart
now, naming what a restart ends from `pane list` and `job list`: the workers
mid-turn, the jobs running or queued. On your yes in that conversation it runs
`dashboard app restart` (`update.rebuilt`): the quit's own steps run without
the quit question, so the conversations the next launch resumes are saved, and
the app opens again from the new install. The app takes that one request from
the newer command, and refuses it while its install is still the build it runs
or it is a development run, and a second one while a restart is under way. On
a no nothing restarts: quit and open the app yourself when it suits you. The
running-app guard refuses an agent's hand quit, kill or replacement of the
install (workflow-decision-7).

As the new build opens, by `dashboard app restart` or a launch of yours, it finds the old build's
pane host still holding the shells, quits it and starts its own before any project opens
(panes-decision-3). Every pane starts again by itself: an agent pane resumes its conversation, as
after a machine restart, and a plain shell's pane starts its shell where it ran. Whatever ran in a
terminal ends: a running job, a command typed at a prompt, unsaved changes in the editor, and the
agent's turn under way, which carries on from its next prompt. The editor starts again when its view
opens.

On Windows the running app holds its install folder, so `scripts/rebuild.sh`
stops before the swap. An app from before `dashboard app restart` refuses it as
another build: quit and open it yourself.

The settings screen's Check for updates row (`updates.check`, default on) turns
the launch and six-hourly check off. The key still checks when pressed.

### Stable and pre-releases

The Update channel row (`updates.preReleases`, default off) says which releases
a check looks at (updates-decision-3):

- Off, stable: the one release GitHub calls latest, never an alpha or a beta.
- On, pre-releases: the newest of either kind, so alpha.1 is offered alpha.2,
  then beta.1, then 3.0.0.

A running alpha with the row off is offered only a stable release newer than it.
Until there is one the dialog says pre-releases are off, not that the alpha is
the newest release. The row is read on the next check.

### Each platform

- **Linux**: `Dashboard-linux-x64-<version>.zip`, unpacked into
  `.dashboard.update` beside the install, write access for other accounts
  taken off (the release's zip stores its files as 0777), and swapped into the
  install folder (`~/.local/opt/dashboard` for `scripts/rebuild.sh` installs)
  the way `scripts/rebuild.sh` swaps: the staged `app.asar` must carry
  `<version>+` first, then rename the old one aside, rename the new one in,
  delete the old one. The `dashboard` launcher is left as it is.
- **Windows**: Squirrel's `Update.exe`, through Electron's `autoUpdater`,
  pointed at the release's download folder, where `release.yml` uploads
  `RELEASES` and the nupkg. Squirrel checks the package itself. Works unsigned.
  A build with no `Update.exe` one folder above its executable's (a
  `scripts/rebuild.sh` install in `%LOCALAPPDATA%\Programs\Dashboard`) is
  refused at the check: "this build came from scripts/rebuild.sh; it updates
  by rebuilding".
- **macOS (Apple silicon)**: `Dashboard-darwin-arm64-<version>.zip`, unpacked
  with `ditto` beside `/Applications/Dashboard.app`, swapped in the same way,
  then `com.apple.quarantine` cleared. Electron's `autoUpdater` refuses unsigned
  mac builds, so this is a swap by hand. If Gatekeeper still blocks the new
  build, the dialog says so and points at the README's Install section.

Any other machine (Linux on arm, an Intel mac) is refused by the check with the
reason, and so is a development run (`pnpm start`), which updates by pulling
and rebuilding: neither is offered an Update it cannot take. Everything that
reads or deletes an `app.asar` runs as `grep` and `rm`, as `rebuild.sh` does,
because Electron's `fs` treats an `.asar` as a folder.

## Files

- `src/shared/app/update.ts`: the release and state types, `UpdateView` (the
  state and whether the terminals run another version), the dialog's rows,
  title and the status bar line
- `src/main/update/release.ts`: GitHub's answer read, newer or not, which
  download, where the install is (updates-decision-1)
- `src/main/update/install.ts`: download and its resume, size check, unpack, the swap
- `src/main/actions/update/`: `update.check` and the schedule's settings gate,
  `update.download`, `update.restart`, `update.install` (what the quit
  question's answer does to an armed update), `update.terminals`
  (`terminals.ts`, the pane host of another build replaced), `update.rebuilt`
  (`rebuilt.ts`, the restart onto a build put over the install, which
  `dashboard app restart` asks for), and
  `update-actions.ts`, the wiring
- `src/main/electron/squirrel-installer.ts`: the Windows installer, Electron's own updater
- `src/renderer/app/update-view.ts`: the status bar line and the dialog

## Scenarios

- Given a release newer than the running build, when the app launches, then the
  status bar says it is out.
- Given a local build of the release's own version with another commit, when
  the check runs, then nothing is said.
- Given pre-releases off and 3.0.0-alpha.1 published after 2.86.0, when the
  check runs on 2.86.0, then nothing is said.
- Given pre-releases on, when the check runs on 3.0.0-alpha.2 with alpha.10 out,
  then alpha.10 is offered; with 3.0.0 out as well, 3.0.0 is.
- Given 3.0.0-alpha.1 running with pre-releases off, when the key is pressed,
  then the dialog says they are off on the settings screen.
- Given the Check for updates row off, when six hours pass, then GitHub is not
  asked; when the key is pressed, it is.
- Given Update picked, while the download runs, then the status bar says it is
  downloading and how many MB of how many are down, and an Escape that closes the dialog or
  a click on the bar leaves the line there.
- Given the download running, when a job fails and its message fades, then the
  downloading line is back on the status bar.
- Given a job's failure on the status bar, when the download moves on, then the
  failure stays until it fades and the newest figure is under it.
- Given 200 MB of 300 down, when the connection drops, then the download asks for
  the last 100 MB and goes on.
- Given a download stopped by a quit, when the app opens again and Update is
  picked, then it carries on from what was down.
- Given a partial file of 2.81.0, when 2.86.1 is downloaded, then the file of
  2.81.0 is deleted.
- Given a download that comes down short, when it finishes, then nothing is
  unpacked and the dialog says why.
- Given a staged build that does not carry the release's version, when Restart
  is picked, then the install is left as it is and the app does not restart.
- Given Restart picked and the quit answered Quit, when the swap fails, then
  the install is left as it is, the log says why, and the app quits without
  restarting.
- Given Restart picked, when the quit question is cancelled, then the install is
  left as it is and a later quit does not restart the app.
- Given the packaged app running, when `scripts/rebuild.sh` renames a new
  build into its install, then the app keeps running, and the script's last
  lines tell the agent to ask before `dashboard app restart`.
- Given a new build installed, when the agent runs `dashboard app restart` on
  the person's yes, then the app saves what the next launch resumes, quits
  without asking and opens again on the new build.
- Given the install still the build the app runs, when `dashboard app restart`
  runs, then it is refused and nothing restarts.
- Given the new build opening with the old build's pane host holding shells,
  when it starts, then that host is quit before any project opens, agent panes
  resume their conversations, plain shells start again, and the status bar says
  nothing about another version.
- Given a shell that outlives its kill at that launch, when the app opens, then
  the old host is kept for it and the status bar and the dialog's row offer to
  replace it.
- Given Update picked while the dialog's own check is still asking GitHub, when
  the check answers, then the download carries on and Update is not offered
  again.
- Given a screen joined to another Dashboard, when the key is pressed, then it
  is this machine's app that is checked, not the host's.

## Open questions

- Restarting into the new build was checked on Linux only as far as the swap,
  against v2.44.0 swapped into a throwaway folder; the relaunch itself, Windows
  and macOS wait for a release after this one.
