# Updates: decisions

## updates-decision-1: GitHub's releases API, swapped by hand off Windows

The source is `api.github.com/repos/naeemba/dashboard/releases/latest`, public
and unauthenticated. The limit is 60 requests an hour; a check on launch and
every six hours is far under it. There is no update server and no website to
keep.

Electron's `autoUpdater` refuses an unsigned mac build, and has no Linux
updater at all, so both swap the zip in by hand, the way `scripts/rebuild.sh`
does: staged beside the install, checked for the version's stamp, and renamed
in. Windows uses Squirrel, which `release.yml` already feeds.

Only the semver is compared. The commit in the stamp moves with every merge, so
comparing it would offer v2.44.0 to every local build of main past that tag.

## updates-decision-2: A rebuild restarts the app only on the person's yes, through `dashboard app restart`

Decided on 2026-12-18. From 2026-12-16 the app watched its install and
restarted onto a build put over it within three seconds, unasked. 2.78.0's
release restarted it under agents at work and ended their running jobs: "that
was not good, my agents were doing something in the app". The watch is gone.
The agent that ran `scripts/rebuild.sh` or `scripts/release.sh` asks the person
instead, listing the workers and jobs a restart ends, and on a yes in that
conversation runs `dashboard app restart` (`update.rebuilt`): the quit's own
save steps, then the app opens from the new install.

- **One request word, taken from any build** (`APP_RESTART_REQUEST` in
  `app-handshake.ts`). The `dashboard` launcher is the new build and the app
  the old one, and the app refuses a command of another build. The restart is
  one word with nothing after it, so every build that knows it reads it alike.
  Electron's second-launch hand-over (`dashboard --restart`) was the other
  door: it crosses builds too, but answers nothing, so an agent could not tell
  a refusal from a restart.
- **Refused unless a new build is installed** (`installReplaced`): the door
  restarts onto a build, never an app with nothing new to run.
- **Never starts an app** (`mayStartApp`): with none running there is nothing to
  restart.
- **`job list` reads across builds** like `pane list`, so the agent can name the
  running jobs before the person answers.
- **Kept from the automatic restart**: at a launch the person chose, a pane
  host of another build is replaced and every pane comes back
  (panes-decision-3).

## updates-decision-3: The update channel is a toggle, and stable asks GitHub for its latest

Agreed on 2026-12-23, with v3's alphas and betas published beside 2.x's patches
(workflow-decision-21).

- **Stable by default**, reading `releases/latest` as before. GitHub never
  answers it with a pre-release, so builds from before the setting are safe too.
- **Two channels, so one on/off row** (`updates.preReleases`). A third channel
  would make it a choice.
- **Pre-releases reads the last 30 releases** and takes the highest version, not
  the last published: a 2.86.1 cut after alpha.3 is not newer than it.
- **An alpha with the row off is told so.** "v3.0.0-alpha.1 is the newest
  release" would be false with alpha.2 out, and nothing would say why it is not
  offered.

## updates-decision-4: A partial download is resumed over one connection, its size in its name

2026-12-25. Through a Tailscale exit node a download ran at about 100 KB/s, and
one that dropped after 45 minutes started over from zero.

- **The size GitHub lists is in the partial file's name**, beside the version the
  release file's name carries. A changed release is then another file, and the
  cleanup deletes whatever is not the one being fetched. A second file recording
  what the first one is could be lost or left behind on its own.
- **A drop is asked again only while each try brings more.** That needs no count
  of tries and no timer, and it ends by itself when the network is gone.
- **No hash check.** A file put up again at the same size and version would mix
  two builds; the zip's own checksums refuse it, and the file is deleted, so the
  next Update starts clean. On a mac `unzip -tq` reads them first: `ditto` unpacks
  a zip that fails them and says nothing.
- **Nothing resumes at launch by itself**: a download is the person's pick.
- Several ranges at once would get past a limit put on each connection. Left out
  until resuming alone proves too slow.
