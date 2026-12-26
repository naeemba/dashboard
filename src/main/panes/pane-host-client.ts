import { spawn as spawnProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import net from 'node:net';
import { hostProof, line, lineReader, paneOfKey, type FromHost, type SpawnRequest, type Survivor, type ToHost } from './pane-host-protocol';
import { spawnShell, type PaneShell, type ShellExit } from './pane-shell';
import { attempt, reachHost, stopsAnswering, type LaunchFailure } from './host-socket';
import { hostBuildVerdict, type HostBuildVerdict } from './host-build';
import { posixQuoted, taskArguments } from '../../shared/panes/shell';
import { failureText } from '../../shared/errors/failure';
import { NODE_TOO_OLD, NODE_TOO_OLD_EXIT } from '../runner/runner-node';

// The app's half of the pane host: the shells main asks for, run in the host when there is one and in
// this process when there is not. panes-decision-1 says why, and what costs what.
export type PaneHost = {
  // Settled once the host has answered with the shells it kept, or once there is no host to ask. A
  // project opened before this would start fresh shells beside the ones it already has.
  ready: Promise<void>;
  spawn(request: SpawnRequest): PaneShell;
  // Takes back the shells the host kept for this project, each once.
  adopt(projectPath: string): { survivor: Survivor; shell: PaneShell }[];
  // Takes the kept shells of this project the launch's replace of another build's host ended, each once:
  // its restore starts a plain shell's pane again (pane.restore).
  endedAtLaunch(projectPath: string): Survivor[];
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
  // Whether the host runs another build than this app's (host-build.ts): kept for the shells it held.
  // False while a replace is under way and once no host is connected.
  runsOlderBuild(): boolean;
  // Quits that host, ending every shell in it, and starts this build's. A replace already under way is
  // joined. Spawns made meanwhile wait for the host after it.
  replace(): Promise<HostReplace>;
  // Told each time runsOlderBuild may have changed: the launch's answer, a replace, the host closing.
  watchBuild(listener: () => void): void;
};

// How a replace went. `held-up`: a shell outlived its kill, so the old host still runs and this app is
// connected to it again; `survivors` are the keys it still runs. `no-host`: no host answered after it.
export type HostReplace = { outcome: 'replaced' } | { outcome: 'no-host' } | { outcome: 'held-up'; survivors: Survivor[] };

type HostShell = PaneShell & { hear(message: FromHost): void; lose(why: string): void };

// What a pane shows for a shell lost with the host, which has no exit code of its own to give.
const LOST_EXIT = 1;
// Why every shell it held ended, as a terminal agent's main is told it (dead-agent.ts).
const HOST_STOPPED = 'its connection closed, so every pane it ran has ended';
const HOST_REPLACED = 'it ran another version and was replaced, so every pane it ran has ended';
const NO_HOST = 'no pane host came up again, so the pane never started';
// How long the first answer may take. A real host answers on connect, even with megabytes of screens.
const ANSWER_WAIT_MS = 10_000;

export function paneHost(options: {
  // Null when there is no address this run (paneHostAddress).
  socket: string | null;
  // On Windows, what the host proves it holds before it is sent anything but hello.
  token?: string;
  launch(socket: string): LaunchFailure;
  // What answered at the socket failed the proof: it is not this app's host.
  impostor?(): void;
  // In place of ANSWER_WAIT_MS, for a test.
  answerWaitMs?: number;
  // How long a launched host is waited for (reachHost), and a quit one to go (stopsAnswering); a test
  // passes 0.
  connectTries?: number;
  // This app's build stamp, weighed against the host's (host-build.ts). Without it any host is adopted.
  build?: string;
  // Keeps a host of another build holding shells at launch, as a held-up replace does, for a test of
  // what follows; the app replaces it (panes-decision-3).
  keepOlder?: boolean;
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
  // The kept shells the launch's replace ended, until each project's restore takes its own.
  let ended: Survivor[] = [];
  // The connected host's build stamp, when it said one.
  let hostBuild: string | undefined;
  const shells = new Map<string, HostShell>();
  // While a replace runs, what main sends waits here for the host after it, spawns included, so no
  // shell starts in this process for the gap and dies with it.
  let holding = false;
  let held: ToHost[] = [];
  let replacing: Promise<HostReplace> | null = null;
  // The spawns the host has not answered yet, by key, with what was sent for the key since the first of
  // them: a host that goes for a failed spawn drops them all, and the next is sent them again. While a
  // key is here, what the host says under it is of the shell before the one spawned last. And whether a
  // spawn has failed in the connected host, before this app connected included (pane-host-server.ts's
  // hostLeaves).
  const unanswered = new Map<string, ToHost[]>();
  let spawnFailed = false;
  let changed = (): void => undefined;
  const send = (message: ToHost): void => {
    if (message.type !== 'hello') unanswered.get(message.key)?.push(message);
    if (holding) held.push(message);
    else connection?.write(line(message));
  };
  // The host answers a key's spawns in the order they were sent, each once: with its pid, or with the exit
  // of one that never started.
  function answered(key: string): void {
    const sent = unanswered.get(key) ?? [];
    const next = sent.findIndex(({ type }, index) => index > 0 && type === 'spawn');
    if (next === -1) unanswered.delete(key);
    else unanswered.set(key, sent.slice(next));
  }
  const liveKeys = (): string[] => [...shells.keys(), ...kept.map(({ key }) => key)];

  // Settles `ready` only once a host of another build has been replaced, so no project adopts from it
  // or spawns in it.
  async function start(): Promise<void> {
    // Not waited on: an older host has nothing the new one needs.
    for (const older of options.older ?? []) {
      void endOlderHost(older, options.answerWaitMs ?? ANSWER_WAIT_MS).then((ended) => {
        for (const { unit } of ended) if (unit !== undefined) options.stopScope?.(unit);
      });
    }
    await connect();
    await replaceAtLaunch();
    changed();
  }

  // At launch a host of another build is replaced whatever it holds (panes-decision-3): no project has
  // adopted from it yet, so each comes back as after a launch with no host, its conversations resumed,
  // and its plain shells start again from `ended`. A shell that outlives its kill holds the host up and
  // is kept with the rest of what still runs, as before.
  async function replaceAtLaunch(): Promise<void> {
    if (options.keepOlder === true && verdict() === 'keep-older') return;
    if (!runsOlder()) return;
    const before = kept;
    const result = await replaceHost();
    const survivors = result.outcome === 'held-up' ? result.survivors.map(({ key }) => key) : [];
    ended = before.filter(({ key }) => !survivors.includes(key));
  }

  // The survivors of `list` that are this project's, and the rest.
  const ofProject = (list: Survivor[], projectPath: string): [Survivor[], Survivor[]] => [
    list.filter((survivor) => paneOfKey(survivor.key).projectPath === projectPath),
    list.filter((survivor) => paneOfKey(survivor.key).projectPath !== projectPath),
  ];

  // The connected host weighed against this build (host-build.ts); null with no host or no build.
  const verdict = (): HostBuildVerdict | null => (connection === null || options.build === undefined ? null : hostBuildVerdict(options.build, hostBuild, liveKeys().length));
  // Connected to a host that said another build than this app's, or none.
  const runsOlder = (): boolean => verdict() !== null && verdict() !== 'adopt';

  // A host of another build kept after launch, held up by a shell that outlived its kill, is replaced
  // once the last shell it held has ended or a spawn in it failed (panes-decision-3). The app decides it, since a host
  // exits under a connected app only once it holds nothing after a spawn in it failed, and an older
  // one runs its own idle rule.
  // One held up is tried again on the next exit that leaves it empty: the shell that held it up is kept
  // until it ends.
  async function replaceIfEmpty(): Promise<void> {
    if (holding || replacing !== null || verdict() !== 'replace') return;
    await replaceHost();
  }

  // Every shell this app runs in the host ended for `why`, and the connection forgotten.
  function dropConnection(why: string): void {
    connection = null;
    kept = [];
    for (const shell of shells.values()) shell.lose(why);
    shells.clear();
    unanswered.clear();
  }

  // Set before the swap's first step, so a listener told it has started joins it rather than starting
  // a second.
  function replaceHost(): Promise<HostReplace> {
    if (replacing !== null) return replacing;
    let settle: (result: HostReplace) => void = () => undefined;
    replacing = new Promise((resolve) => { settle = resolve; });
    void swapHost().then((result) => {
      replacing = null;
      settle(result);
    });
    return replacing;
  }

  // The connected host quit in the messages every version knows, since it is another build's: each
  // shell it runs killed and the connection closed, after which it exits as it does once no app is
  // left and its last shell has ended (pane-host-server.ts). Then this build's host is started and
  // connected. A shell that outlives its kill holds the old one up, and it is connected to again.
  async function swapHost(): Promise<HostReplace> {
    const open = connection;
    if (open === null || options.socket === null) return { outcome: 'no-host' };
    holding = true;
    try {
      for (const key of liveKeys()) open.write(line({ type: 'kill', key }));
      for (const { unit } of kept) if (unit !== undefined) options.stopScope?.(unit);
      dropConnection(HOST_REPLACED);
      open.end();
      changed();
      await stopsAnswering(options.socket, options.connectTries);
    } finally {
      holding = false;
    }
    await reconnect();
    if (connection === null) return { outcome: 'no-host' };
    if (runsOlder()) return { outcome: 'held-up', survivors: [...kept] };
    return { outcome: 'replaced' };
  }

  // Reaches the host again, which launches this build's when none answers, with what main sends
  // meanwhile held and then sent there, after `resent`.
  async function reconnect(resent: ToHost[] = []): Promise<void> {
    holding = true;
    try {
      await connect();
    } finally {
      holding = false;
    }
    const waiting = [...resent, ...held];
    held = [];
    // Straight to the host: each was counted in `unanswered` as it was first sent.
    if (connection === null) dropConnection(NO_HOST);
    else for (const message of waiting) connection.write(line(message));
    changed();
  }

  // The host went because a spawn in it failed and it held nothing (pane-host-server.ts's hostLeaves):
  // a spawn failed in it, and it ran no kept shell nor one it had answered. Any other
  // close is a crash, and stays lost: reached again, a host that crashes on connecting would be
  // launched forever.
  const leftEmpty = (): boolean => spawnFailed && kept.length === 0 && [...shells.values()].every(({ pid }) => pid === 0);

  // The host is reached again, which starts this build's, and the spawns it never answered are sent
  // there, each with what followed it, and stay unanswered until the next host answers them. The one
  // that failed is not among them, since its exit came first, so a shell that cannot start anywhere
  // ends each host once.
  function leftHost(): void {
    const resent = [...unanswered.values()].flat();
    connection = null;
    void reconnect(resent);
  }

  async function connect(): Promise<void> {
    const socketPath = options.socket;
    if (socketPath === null) {
      options.lost('The pane host\'s pipe token could not be read or made; shells die with the app this run');
      return;
    }
    const open = await reachHost(socketPath, options.launch, options.connectTries);
    if (open === null || 'notStarted' in open) {
      const why = open === null ? `No pane host answered at ${socketPath}` : `The pane host could not start: ${open.notStarted}`;
      options.lost(`${why}; shells die with the app this run`);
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
          hostBuild = message.build;
          spawnFailed = message.spawnFailed === true;
          connection = open;
          return resolve();
        }
        // A host quit for another (swapHost) can still be saying what its shells did, under a key a pane
        // has spawned again since.
        if (connection !== open) return;
        const unstarted = message.type === 'exit' && message.unstarted !== undefined;
        if (message.type === 'exit') {
          if (unstarted) spawnFailed = true;
          // A kept shell no project took back ends too, or the host would read as holding it forever.
          kept = kept.filter(({ key }) => key !== message.key);
        }
        // A host from before that exit said `unstarted` tells a failed spawn by the bare 127 alone. A real
        // shell's exit carries a signal, 0 when none killed it, except on Windows, where one replaced there
        // that ended with 127 is taken for a failed spawn.
        const failedInOlder = message.type === 'exit' && message.code === 127 && message.signal === undefined && runsOlder();
        if (message.type === 'spawned' || unstarted || failedInOlder) answered(message.key);
        // Still of the shell before this one, whose end was on its way as this one was spawned.
        if (unanswered.has(message.key)) return;
        const shell = shells.get(message.key);
        shell?.hear(message);
        if (message.type !== 'exit') return;
        if (shells.get(message.key) === shell) shells.delete(message.key);
        void replaceIfEmpty();
      }));
      open.on('close', () => {
        if (!settled && token !== undefined) return impostor();
        if (settled && connection !== open) return;
        if (settled && leftEmpty()) {
          leftHost();
          return;
        }
        settled = true;
        clearTimeout(silence);
        options.lost('The pane host stopped; every pane it ran has ended');
        dropConnection(HOST_STOPPED);
        changed();
        resolve();
      });
    });
  }

  function track(key: string, shell: HostShell): HostShell {
    shells.set(key, shell);
    return shell;
  }

  return {
    ready: start(),
    spawn(request) {
      if (connection === null && !holding) return spawnShell(request);
      if (!unanswered.has(request.key)) unanswered.set(request.key, []);
      send({ type: 'spawn', ...request });
      // The shell itself is in the foreground until the host's first reading says otherwise. An empty
      // name would read as a program to the busy check, and a pane at its prompt would refuse a ship.
      return track(request.key, hostShell(request.key, { pid: 0, cols: request.cols, rows: request.rows, foreground: request.file }, '', send));
    },
    adopt(projectPath) {
      const [taken, rest] = ofProject(kept, projectPath);
      kept = rest;
      return taken.map((survivor) => ({ survivor, shell: track(survivor.key, hostShell(survivor.key, survivor, survivor.screen, send)) }));
    },
    endedAtLaunch(projectPath) {
      const [taken, rest] = ofProject(ended, projectPath);
      ended = rest;
      return taken;
    },
    unclaimed() {
      const taken = kept;
      kept = [];
      return taken;
    },
    keep(survivors) { kept.push(...survivors); },
    killKept: (key) => send({ type: 'kill', key }),
    holds: () => connection !== null || holding,
    liveKeys,
    runsOlderBuild: runsOlder,
    replace: replaceHost,
    watchBuild(listener) { changed = listener; },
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
  let unstarted: string | undefined;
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
      listener({ exitCode, signal, lost, unstarted });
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
      if (message.type === 'exit') ({ code: exitCode, signal, unstarted } = message);
      flush();
    },
    lose(why) {
      if (exitCode === undefined) { exitCode = LOST_EXIT; lost = why; }
      flush();
    },
  };
}

// Starts the host detached, as hostLaunch says. No way to start one means no host.
export function launchPaneHost(shell: string | undefined, entry: string, socket: string, home: string, tokenFile?: string): Promise<string> {
  const launch = hostLaunch(process.platform, shell, entry, socket, tokenFile);
  if (launch === null) return Promise.resolve('$SHELL is not set');
  // windowsHide: detached on Windows gives the host a console window of its own, which would sit open.
  const child = spawnProcess(launch.file, launch.args, { detached: true, stdio: 'ignore', cwd: home, windowsHide: true });
  child.unref();
  return new Promise((resolve) => {
    child.on('error', (error: NodeJS.ErrnoException) => resolve(error.code === 'ENOENT' ? `${launch.file} was not found` : failureText(error)));
    // A host that leaves with 0 found another answering at its address (claimHostSocket): the next try reaches it.
    child.on('exit', (code, signal) => {
      // 127 is a shell's own word for a program it did not find.
      if (code === 127) resolve(`${launch.file} found no node on its PATH`);
      else if (code === NODE_TOO_OLD_EXIT) resolve(NODE_TOO_OLD);
      else if (code !== 0) resolve(`${launch.file} ended with ${code ?? signal} and nothing answers at ${socket}`);
    });
  });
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
