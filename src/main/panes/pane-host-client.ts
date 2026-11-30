import { spawn as spawnProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import net from 'node:net';
import { hostProof, line, lineReader, paneOfKey, type FromHost, type SpawnRequest, type Survivor, type ToHost } from './pane-host-protocol';
import { spawnShell, type PaneShell, type ShellExit } from './pane-shell';
import { attempt, reachHost } from './host-socket';
import { posixQuoted, taskArguments } from '../../shared/panes/shell';

// The app's half of the pane host: the shells main asks for, run in the host when there is one and in
// this process when there is not. panes-decision-1 says why, and what costs what.
export type PaneHost = {
  // Settled once the host has answered with the shells it kept, or once there is no host to ask. A
  // project opened before this would start fresh shells beside the ones it already has.
  ready: Promise<void>;
  spawn(request: SpawnRequest): PaneShell;
  // Takes back the shells the host kept for this project, each once.
  adopt(projectPath: string): { survivor: Survivor; shell: PaneShell }[];
  // Takes every kept shell no project has taken back, for the launch to end once its restore is done.
  unclaimed(): Survivor[];
  // Puts kept shells back for a later adopt: a project the session named that has not opened yet.
  keep(survivors: readonly Survivor[]): void;
  // Kills a kept shell by its key, taken back or not.
  killKept(key: string): void;
  // Whether a shell spawned now runs in the host, and so outlives this process.
  holds(): boolean;
  // The key of every shell the host runs for this app: taken back, spawned, or kept for a later adopt.
  liveKeys(): string[];
};

type HostShell = PaneShell & { hear(message: FromHost): void; lose(why: string): void };

// What a pane shows for a shell lost with the host, which has no exit code of its own to give.
const LOST_EXIT = 1;
// Why every shell it held ended, as a terminal agent's main is told it (dead-agent.ts).
const HOST_STOPPED = 'its connection closed, so every pane it ran has ended';
// How long the first answer may take. A real host answers on connect, even with megabytes of screens.
const ANSWER_WAIT_MS = 10_000;

export function paneHost(options: {
  // Null when there is no address this run (paneHostAddress).
  socket: string | null;
  // On Windows, what the host proves it holds before it is sent anything but hello.
  token?: string;
  launch(): void;
  // What answered at the socket failed the proof: it is not this app's host.
  impostor?(): void;
  // In place of ANSWER_WAIT_MS, for a test.
  answerWaitMs?: number;
  // How long a launched host is waited for (reachHost); a test passes 0.
  connectTries?: number;
  // Where hosts of older protocol versions listen, whose shells are ended (olderHostSockets).
  older?: readonly string[];
  // The scope of a shell an older host kept, stopped once the shell is killed, so what it detached
  // ends with it as pane.reap's does.
  stopScope?(unit: string): void;
  // The host was never reached, or went: shells from then on are this process's and die with it.
  lost(message: string): void;
}): PaneHost {
  let connection: net.Socket | null = null;
  let kept: Survivor[] = [];
  const shells = new Map<string, HostShell>();
  const send = (message: ToHost): void => { connection?.write(line(message)); };

  async function connect(): Promise<void> {
    // Not waited on: an older host has nothing the new one needs.
    for (const older of options.older ?? []) {
      void endOlderHost(older, options.answerWaitMs ?? ANSWER_WAIT_MS).then((ended) => {
        for (const { unit } of ended) if (unit !== undefined) options.stopScope?.(unit);
      });
    }
    const socketPath = options.socket;
    if (socketPath === null) {
      options.lost('The pane host\'s pipe token could not be read or made; shells die with the app this run');
      return;
    }
    const open = await reachHost(socketPath, options.launch, options.connectTries);
    if (open === null) {
      options.lost(`No pane host answered at ${socketPath}; shells die with the app this run`);
      return;
    }
    const { token } = options;
    const nonce = token === undefined ? undefined : randomBytes(16).toString('hex');
    // Anything can listen at a pipe's name; only the host can answer the nonce.
    const proven = (proof: string | undefined): boolean => token === undefined || nonce === undefined || proof === hostProof(token, nonce);
    await new Promise<void>((resolve) => {
      let settled = false;
      // Ends the wait for the first answer with this app running its shells itself.
      const turnAway = (message: string): void => {
        settled = true;
        clearTimeout(silence);
        options.lost(message);
        open.destroy();
        resolve();
      };
      // What answered is not this app's host: a wrong proof, or on Windows none at all (a close, a busy
      // without one, silence). Renewing the token gives the next launch a name nobody has seen.
      const impostor = (): void => {
        try {
          options.impostor?.();
        } catch {
          // The next launch tries the same name, and is turned down the same way.
        }
        turnAway(`Something other than the pane host answered at ${socketPath}; shells die with the app this run`);
      };
      // A real host answers at once; one that never does would hold every project from opening.
      const silence = setTimeout(() => {
        if (token !== undefined) return impostor();
        turnAway(`The pane host at ${socketPath} did not answer; shells die with the app this run`);
      }, options.answerWaitMs ?? ANSWER_WAIT_MS);
      open.setEncoding('utf8');
      open.write(line({ type: 'hello', nonce }));
      open.on('data', lineReader<FromHost>((message) => {
        if (message.type === 'busy' || message.type === 'panes') {
          if (settled) return;
          if (!proven(message.proof)) return impostor();
          if (message.type === 'busy') {
            return turnAway(`Another Dashboard on the same user data holds the pane host at ${socketPath}; shells die with the app this run`);
          }
          settled = true;
          clearTimeout(silence);
          kept = message.panes;
          connection = open;
          return resolve();
        }
        shells.get(message.key)?.hear(message);
        if (message.type === 'exit') shells.delete(message.key);
      }));
      open.on('close', () => {
        if (!settled && token !== undefined) return impostor();
        if (settled && connection !== open) return;
        settled = true;
        clearTimeout(silence);
        options.lost('The pane host stopped; every pane it ran has ended');
        connection = null;
        kept = [];
        for (const shell of shells.values()) shell.lose(HOST_STOPPED);
        shells.clear();
        resolve();
      });
    });
  }

  function track(key: string, shell: HostShell): HostShell {
    shells.set(key, shell);
    return shell;
  }

  return {
    ready: connect(),
    spawn(request) {
      if (connection === null) return spawnShell(request);
      send({ type: 'spawn', ...request });
      // The shell itself is in the foreground until the host's first reading says otherwise. An empty
      // name would read as a program to the busy check, and a pane at its prompt would refuse a ship.
      return track(request.key, hostShell(request.key, { pid: 0, cols: request.cols, rows: request.rows, foreground: request.file }, '', send));
    },
    adopt(projectPath) {
      const taken = kept.filter((survivor) => paneOfKey(survivor.key).projectPath === projectPath);
      kept = kept.filter((survivor) => !taken.includes(survivor));
      return taken.map((survivor) => ({ survivor, shell: track(survivor.key, hostShell(survivor.key, survivor, survivor.screen, send)) }));
    },
    unclaimed() {
      const taken = kept;
      kept = [];
      return taken;
    },
    keep(survivors) { kept.push(...survivors); },
    killKept: (key) => send({ type: 'kill', key }),
    holds: () => connection !== null,
    liveKeys: () => [...shells.keys(), ...kept.map(({ key }) => key)],
  };
}

// The shells a host of an older protocol version kept, killed: said in the messages every version keeps
// (pane-host-protocol.ts's olderHostSockets). One busy with an app of its own version — an older build
// still running on the same user data — is left alone, and so is one that has not answered within
// `waitMs`: silence names no keys, and a host that hangs may be one an app of its version is still
// greeting. An answer arriving after the wait kills nothing either; the next launch asks again. The
// host exits by itself once its last shell has and no app is connected. Answers the shells it killed,
// whose scopes the caller stops.
export async function endOlderHost(socketPath: string, waitMs = ANSWER_WAIT_MS): Promise<Survivor[]> {
  const open = await attempt(socketPath);
  if (open === null) return [];
  return new Promise((resolve) => {
    let settled = false;
    const done = (ended: Survivor[]): void => {
      settled = true;
      clearTimeout(silence);
      open.end();
      resolve(ended);
    };
    const silence = setTimeout(() => done([]), waitMs);
    open.on('error', () => done([]));
    open.on('close', () => done([]));
    open.setEncoding('utf8');
    open.on('data', lineReader<FromHost>((message) => {
      if (settled) return;
      if (message.type === 'busy') return done([]);
      if (message.type !== 'panes') return;
      for (const { key } of message.panes) open.write(line({ type: 'kill', key }));
      done(message.panes);
    }));
    open.write(line({ type: 'hello' }));
  });
}

// A shell the host runs, as main sees it. What arrives before main has listened is held, and handed
// over a turn later: an adopted pane's screen arrives with it, and openProject tells the renderer the
// pane exists only after it has adopted, so a byte sent at once would have no pane to land in.
export function hostShell(
  key: string,
  start: { pid: number; cols: number; rows: number; foreground: string },
  screen: string,
  send: (message: ToHost) => void,
): HostShell {
  let { pid, cols, rows, foreground } = start;
  let unheard = screen;
  let exitCode: number | undefined;
  let signal: number | undefined;
  let dataListener: ((data: string) => void) | undefined;
  let lost: string | undefined;
  let exitListener: ((event: ShellExit) => void) | undefined;
  function flush(): void {
    if (dataListener !== undefined && unheard !== '') {
      const data = unheard;
      unheard = '';
      dataListener(data);
    }
    if (exitListener !== undefined && exitCode !== undefined) {
      const listener = exitListener;
      exitListener = undefined;
      listener({ exitCode, signal, lost });
    }
  }
  return {
    get pid() { return pid; },
    get process() { return foreground; },
    get cols() { return cols; },
    get rows() { return rows; },
    kept: true,
    write: (data) => send({ type: 'write', key, data }),
    resize(nextCols, nextRows) {
      cols = nextCols;
      rows = nextRows;
      send({ type: 'resize', key, cols, rows });
    },
    kill: () => send({ type: 'kill', key }),
    pause: () => send({ type: 'pause', key }),
    resume: () => send({ type: 'resume', key }),
    onData(listener) {
      dataListener = listener;
      setImmediate(flush);
    },
    onExit(listener) {
      exitListener = listener;
      setImmediate(flush);
    },
    hear(message) {
      if (message.type === 'spawned') pid = message.pid;
      if (message.type === 'foreground') foreground = message.name;
      if (message.type === 'data') unheard += message.data;
      if (message.type === 'exit') ({ code: exitCode, signal } = message);
      flush();
    },
    lose(why) {
      if (exitCode === undefined) { exitCode = LOST_EXIT; lost = why; }
      flush();
    },
  };
}

// Starts the host detached, as hostLaunch says. No way to start one means no host.
export function launchPaneHost(shell: string | undefined, entry: string, socket: string, home: string, tokenFile?: string): void {
  const launch = hostLaunch(process.platform, shell, entry, socket, tokenFile);
  if (launch === null) return;
  // windowsHide: detached on Windows gives the host a console window of its own, which would sit open.
  const child = spawnProcess(launch.file, launch.args, { detached: true, stdio: 'ignore', cwd: home, windowsHide: true });
  child.on('error', () => undefined);
  child.unref();
}

// Through the user's login shell on a mac or Linux: the host runs on the `node` a pane's shell finds,
// which an app started from a launcher does not have on its PATH. node-pty's binary is N-API, so the
// copy the app ships loads there too. Windows hands every app the PATH the user set, and has no POSIX
// shell to read hostCommand, so `node` is started straight, with the file holding the pipe's token.
export function hostLaunch(platform: string, shell: string | undefined, entry: string, socket: string, tokenFile?: string): { file: string; args: string[] } | null {
  if (platform === 'win32') return { file: 'node', args: tokenFile === undefined ? [entry, socket] : [entry, socket, tokenFile] };
  if (!shell) return null;
  return { file: shell, args: taskArguments(shell, hostCommand(entry, socket)) };
}

export function hostCommand(entry: string, socket: string): string {
  return `exec node ${posixQuoted(entry)} ${posixQuoted(socket)}`;
}
