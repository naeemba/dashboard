import { editorArguments, plainShellArguments } from '../../shared/panes/shell';
import { EDITOR_INDEX, paneFromId, sizeOfPane } from '../../shared/panes/terminals';
import { editorSocket, keptEditorSocket, removeSocket } from '../nvim/nvim-remote';
import { paneKey } from './pane-host-protocol';
import { screenCopyWhile, type PaneScreenCopy } from './pane-screen-copy';
import type { PaneHost } from './pane-host-client';
import { foregroundName, type PaneShell } from './pane-shell';
import { programStatusReader } from './program-status';
import { runsAnAgent, type PaneCommand } from '../../shared/panes/pane-reading';
import { projectName } from '../workers/project-names';
import type { ScopedCommand, ScopeRequest } from '../processes/scope';
import type { Screens } from '../../shared/remote-host/screens';
import { leasedPaneEnvironment, type PaneLeases } from '../command/pane-environment';
import { pageFolder } from '../projects/page-folder';
import { isRefused } from '../actions/action';
import { DEATH_OUTPUT_KEPT, type Death } from './dead-agent';
import { failureText } from '../../shared/errors/failure';
import type { WorkerState } from '../../shared/app/bridge';

// Every pane's shell as main holds it, the editor's included: spawned through the pane host or taken
// back from it after a restart, and listened to the one way every way.
// Main-process spawning, out of main.ts because main had reached its 600-line ceiling; main hands
// over what only it has.
export function paneShells(main: {
  host: PaneHost;
  commands: ReadonlyMap<string, PaneCommand>;
  screens: Screens;
  environment: Record<string, string>;
  leases: PaneLeases;
  temporary: string;
  // Where a kept editor's socket goes (nvim-remote.ts's keptEditorSocket).
  userData: string;
  shellCommand(): string;
  // The command as it starts inside its systemd scope, or as it is (processes/scope-support.ts).
  scoped(request: ScopeRequest): ScopedCommand;
  projectPath(slot: number): string | undefined;
  send(channel: string, ...payload: unknown[]): void;
  // Whether anything will read a pane's screen copy: pane-screen-copy.ts's screenCopyWhile.
  keepsScreens(): boolean;
  // A pane's own shell ended: what main logs and releases for it, and tells an agent's main
  // (dead-agent.ts).
  ended(id: string, death: Death): void;
  // What a Claude in the pane said of itself that its hooks do not: program-status.ts. Any pane's, so
  // a claude started by hand in a plain shell is marked too.
  workerState(id: string, state: WorkerState): void;
  // Its turn ended, as the same status says, whatever ended it.
  turnOver(id: string): void;
}) {
  const shells = new Map<string, PaneShell>();
  const screenCopies = new Map<string, PaneScreenCopy>();
  // The shell each pane was actually spawned with, written when the pty starts. Not the shell command
  // setting: that is live, and changing it leaves every already-running pane on the shell it started
  // with — which is what the settings screen tells you. A ship reads what the pty says is in the
  // foreground against this, so switching the setting cannot make five panes sitting at prompts read
  // as running a program and refuse every ship after it.
  const startedWith = new Map<string, string>();
  // The systemd scope each pane's shell was asked to run in, for whatever stops or reads the scope
  // later. A pane started with scopes unavailable has none. A pane host from a build before scopes
  // ignores the request and runs the shell unscoped, so its recorded unit does not exist: whatever
  // stops a scope treats "no such unit" as already stopped.
  const scopeUnits = new Map<string, string>();
  // The scopes the pane's screens' Claudes started in. Kept after a session ends, since what it left
  // running is still in there, until the pane goes.
  const screenUnits = new Map<string, Set<string>>();

  // Where the editor of a page listens, for its spawn and for every hand-over to it. Named for the
  // project while the pane host holds the shells, so the nvim it keeps is reached again after a
  // restart; for this process and the page otherwise, when it dies with the app. A host lost mid-run
  // takes the editor with it, and the next one is spawned here under the other name.
  function editorSocketOf(slot: number): string {
    const projectPath = pageFolder(main, slot);
    return main.host.holds() && !isRefused(projectPath)
      ? keptEditorSocket(process.platform, main.userData, projectPath)
      : editorSocket(main.temporary, slot);
  }

  function spawn(id: string): void {
    const entry = main.commands.get(id);
    if (entry === undefined) return;
    const shellCommand = main.shellCommand();
    // The editor listens where editorSocketOf says, so the pane that is restarted listens where the
    // same pane listened before and nothing has to be told the name again. Anything left behind by a
    // previous run — a crash, a kill -9 — is cleared first: nvim refuses to listen on a path that
    // already exists, and the pane would show a one-line error instead of an editor.
    let paneArguments = entry.args;
    if (paneArguments === 'editor') {
      const socket = editorSocketOf(paneFromId(id).slot);
      removeSocket(socket);
      paneArguments = editorArguments(shellCommand, socket);
    } else if (paneArguments.length === 0) {
      paneArguments = plainShellArguments(shellCommand, process.platform);
    }
    const { slot, index } = paneFromId(id);
    const projectPath = main.projectPath(slot) ?? '';
    // An agent's pane is the one running Claude Code as its command (pane.dispatch's terminal half).
    // A screen's Claude runs in the screen host; the shell under it is a plain one.
    const environment = leasedPaneEnvironment(main.environment, id, projectPath, main.leases);
    const scoped = main.scoped({
      kind: runsAnAgent(entry) ? 'agent' : 'shell', id: `${projectName(projectPath)}-${index}`, projectPath, file: shellCommand, args: paneArguments, environment,
    });
    let shell: PaneShell;
    try {
      const { cols, rows } = sizeOfPane(main.screens, id);
      shell = main.host.spawn({
        key: paneKey(projectPath, index),
        file: shellCommand, args: paneArguments, cwd: entry.directory, env: environment, cols, rows,
        scope: scoped.unit === null ? undefined : scoped,
      });
    } catch (error: unknown) {
      // The shell itself may be missing — a stale SHELL_COMMAND, say. The pane shows the same exit line
      // a dead shell shows, rather than the spawn taking the window down. A missing nvim is not this
      // case: the shell starts, fails to find it, and exits 127 on its own. Ended the way a dead shell
      // ends, so an agent's pane is released rather than counted as working under its exit line. A
      // plain shell is not ended: under a screen it is started after main claims the worker, and
      // ending it would drop the screen's worker from its main before the screen starts.
      // Its main is told the spawn's own error, as why it never started.
      if (runsAnAgent(entry)) main.ended(id, { code: 127, output: '', unstarted: failureText(error) });
      screenCopies.get(id)?.exit(127);
      main.send('pty:exit', id, 127);
      return;
    }
    // Before the shell can print: the renderer clears a pane whose last shell exited (page.ts's
    // restartPane) and only then writes what this one says. Every spawn comes through here, whoever
    // asked for it — Enter on a dead pane, the editor's mode key, a ship or dispatch into a dead pane.
    main.send('pty:start', id);
    listenTo(id, shell, shellCommand, scoped.unit ?? undefined);
  }

  // A pane's shell from now on, spawned or kept by the pane host through a restart. Every pane's shell
  // comes through here, so the one line recording what it started with covers every pane there is.
  function listenTo(id: string, shell: PaneShell, shellUsed: string, unit: string | undefined): void {
    startedWith.set(id, shellUsed);
    if (unit === undefined) scopeUnits.delete(id);
    else scopeUnits.set(id, unit);
    const copy = screenCopyWhile(main.keepsScreens, () => shell);
    screenCopies.set(id, copy);
    // The pty's first output is the shell's prompt, printed while the shell holds the foreground, so a
    // reading there marks the shell as past its scope runner (pane-shell.ts's foregroundName) even when
    // nothing asks for one before you start a systemd-run of your own. Nothing polls an in-process pane.
    let pastTheRunner = false;
    // The end of what it printed, for its main's notice should it die (dead-agent.ts).
    let output = '';
    const status = programStatusReader((answer) => shell.write(answer), (state) => main.workerState(id, state), () => main.turnOver(id));
    shell.onData((data) => {
      if (!pastTheRunner) pastTheRunner = foregroundName(shell) !== undefined;
      // Answered before the output reaches the pane, so the answer beats the pane's own reply to the
      // query Claude sends after its probe, which Claude reads as no.
      status.read(data);
      copy.push(data);
      // Trimmed once it is twice what is kept, not at every chunk: a slice copies the whole tail.
      output += data;
      if (output.length > 2 * DEATH_OUTPUT_KEPT) output = output.slice(-DEATH_OUTPUT_KEPT);
      main.send('pty:data', id, data);
    });
    shell.onExit(({ exitCode, signal, lost, unstarted }) => {
      // Only when this is still the pane's shell. A ship kills the shell in the pane it takes and
      // starts the agent in the same tick, and the killed shell's exit arrives after that: without the
      // check it would drop the agent out of the map, leaving nothing for your keystrokes to reach, and
      // tell the renderer a pane that is busy working had died.
      if (shells.get(id) !== shell) return;
      shells.delete(id);
      main.ended(id, { code: exitCode, signal, output: output.slice(-DEATH_OUTPUT_KEPT), lost, unstarted });
      copy.exit(exitCode);
      main.send('pty:exit', id, exitCode);
    });
    shells.set(id, shell);
  }

  // What the pty says is in the foreground of a pane, or nothing when the pane has no shell.
  //
  // Unix only, which is why win32 answers nothing at all. `IPty.process` is a real foreground reading
  // on unix — node-pty's UnixTerminal calls tcgetpgrp(fd) and names whoever holds the terminal — but
  // WindowsTerminal's getter hands back the pty's *name*, which is the `xterm-256color` spawn asked for
  // and never changes. Passing that on would have every pane on Windows read as running a program
  // called xterm-256color from launch, every ship refused with five of them listed, and no gesture
  // that clears it. Nothing is read there, so nothing is in the way: Windows gets the lowest-free-pane
  // behaviour, and what a ship there can take out from under you is the same corner runsAProgram
  // names, one pane wider.
  function foregroundOf(id: string): string | undefined {
    return process.platform === 'win32' ? undefined : foregroundName(shells.get(id));
  }

  // A pane let go of for good. Out of the map before the kill: the exit arrives afterwards and is
  // dropped by the check in listenTo, so no pty:exit goes out for a pane already off the screen.
  // Its ports and temporary folder are freed under the key spawn took them by, which a worker screen's
  // session shares. Under a closing project its slot is already empty, and releaseProject has freed them.
  function drop(id: string): void {
    const { slot, index } = paneFromId(id);
    main.leases.release(main.projectPath(slot) ?? '', index);
    const shell = shells.get(id);
    shells.delete(id);
    shell?.kill();
    screenCopies.delete(id);
    startedWith.delete(id);
    scopeUnits.delete(id);
    screenUnits.delete(id);
  }

  function screenScope(id: string, unit: string): void {
    screenUnits.set(id, (screenUnits.get(id) ?? new Set()).add(unit));
  }

  // Every scope that may hold something the pane started: what pane.close stops.
  function scopesOf(id: string): string[] {
    return [scopeUnits.get(id), ...(screenUnits.get(id) ?? [])].filter((unit) => unit !== undefined);
  }

  // The scopes of every pane of the project, the editor's included: what project.close stops.
  function scopesIn(slot: number): string[] {
    const ids = new Set([...scopeUnits.keys(), ...screenUnits.keys()]);
    return [...ids].filter((id) => paneFromId(id).slot === slot).flatMap(scopesOf);
  }

  // Whether quitting now kills a shell running in this process this time (no host, another Dashboard
  // holds it, or it died): a worker pane's, which the quit question warns of, or an editor's, which it
  // names as stopping rather than coming back. The editor is not work to lose: what it holds is files
  // on disk and nvim's swap files.
  function diesAtQuitWhere(editor: boolean): boolean {
    return [...shells].some(([id, shell]) => diesAtQuit(shell) && (paneFromId(id).index === EDITOR_INDEX) === editor);
  }
  const workDiesAtQuit = (): boolean => diesAtQuitWhere(false);
  const editorDiesAtQuit = (): boolean => diesAtQuitWhere(true);

  return { shells, screenCopies, startedWith, scopeUnits, screenScope, scopesOf, scopesIn, spawn, listenTo, foregroundOf, drop, workDiesAtQuit, editorDiesAtQuit, editorSocketOf };
}

// A shell this process runs itself, which will-quit kills. One the pane host runs is left for the next
// launch.
export function diesAtQuit(shell: PaneShell): boolean {
  return shell.kept !== true;
}
