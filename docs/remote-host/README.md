# Remote host

A second screen: one Dashboard connects to another's session over a websocket
and draws the host's projects and panes as its own. The host owns which
projects are open; every screen's pages follow it.

## Reaching the host

The port in `host.port` opens on `127.0.0.1` only. A screen on another machine
reaches it through a tunnel and connects to the local end:

    ssh -L 7777:127.0.0.1:7777 the-host     # then connect to 127.0.0.1:7777

To listen on the network instead, write the interface into `settings.json` by
hand. The settings screen has no row for it, so it is never set by accident:

    "host": { "port": 7777, "bind": "0.0.0.0" }

`0.0.0.0` is every interface; one address, such as the host's Tailscale
address, opens only that one. The wire is plain `ws://`: see
remote-host-decision-3 before widening it. The log says which address it
listens on.

## Files

Folders: `src/main/remote-host/`, `src/shared/remote-host/`, `src/renderer/remote-host/`.

- Host: `remote-host.ts`, `host-gate.ts`, `host-token.ts`, `host-wiring.ts`,
  `screens.ts`, `session-replay.ts`
- Screen: `remote-client.ts`, `connect-flow.ts`, `pending-requests.ts`
- Both: `remote-protocol.ts`, `remote-ipc.ts`

## Scenarios

- Given only `host.port` is set, when the host starts, then it listens on `127.0.0.1` and a machine
  on the network cannot connect.
- Given `host.bind` is set in the file, when the host starts, then it listens on that interface.
- Given a hello with a token of a different length, when the host checks it, then it refuses the
  token without throwing.
- Given the host holds no token, when a screen says hello with an empty one, then the host refuses
  it.
- Given a screen connects, when its first frame is not a valid hello with the host's token, then the
  host reads nothing else from it.
- Given a screen joins mid-run, when it arrives, then it is shown the projects and every pane's
  recent output.
- Given a pane died and was started again while a screen was off the wire, when the screen
  reconnects, then the replay's `pty:start` clears its exited mark and it takes keys again.
- Given two screens draw one pane, when they report sizes, then the shell gets the smallest columns
  and rows, the way tmux does.
- Given a screen opens a project, when the host pushes `projects:change`, then every screen's pages
  match the host's list.
- Given a screen asks the host for the folder dialog, when the host refuses, then that screen's
  status bar says to type the path on the host (errors-rule-2; main's half in
  `project-actions.test.ts`, the status bar checked by hand).
- Given no `host.port` and the window never away, when a pane prints, then main keeps no screen copy
  of it.
- Given a mac screen on a Linux host, when it reads its keys, then it keeps its own Cmd keys.
- Given the app is running, when it is launched again with `--remote`, then the running app joins
  the remembered host, once its window has restored.
- Given the window is already joined to the remembered host, when the app is launched again with
  `--remote`, then it stays joined: no second connect, no replay.
- Given a connect overtaken by a newer one, when it settles, then `host:connect` answers
  `{ joined: false }` and the settings keep the newer one's host; a refused join answers
  `{ refused }` (errors-rule-2).

## Open questions

- With the feature off (Remote host, in the settings), the port closes and each joined screen is
  dropped; on again it listens. `host.port` itself is read once, at launch.
- With no `host.port`, main copies a pane's screen only while this window
  shows another host (`screenCopyWhile` in `pane-screen-copy.ts`). Coming
  home, a pane shows only what it printed while you were away, and one that
  printed nothing is blank until it next prints. Seeding the copy from the
  pane host's own when the window leaves would fix it, at the cost of a
  protocol message.
