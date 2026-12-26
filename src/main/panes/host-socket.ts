import net from 'node:net';
import { setTimeout as pause } from 'node:timers/promises';
import { canConnect } from '../app/can-connect';
import { hostProof, line, lineReader, prepareHostSocket } from './pane-host-protocol';

// The socket code the pane host, the screen host and the runner share: an app reaching a host, starting it when
// nothing answers, and a host taking one app at a time. Kept apart from pane-host-server.ts and
// pane-host-client.ts, which load node-pty, so the bundles of the other two do not.

// A first launch starts the host through a login shell, which takes most of a second.
const CONNECT_TRIES = 50;
const CONNECT_PAUSE_MS = 100;

// Why a host just launched could not start, once that is known. It never settles for one that may still
// answer; undefined from a launcher that cannot tell.
export type LaunchFailure = Promise<string> | undefined;

// A host's socket, starting the host when nothing answers on it. Null when none answered in time.
export async function reachHost(socketPath: string, launch: (socketPath: string) => LaunchFailure, tries = CONNECT_TRIES): Promise<net.Socket | { notStarted: string } | null> {
  const running = await attempt(socketPath);
  if (running !== null) return running;
  const failed = launch(socketPath) ?? new Promise<never>(() => undefined);
  for (let tried = 0; tried < tries; tried += 1) {
    const notStarted = await Promise.race([failed, pause(CONNECT_PAUSE_MS)]);
    // After a failure too: the host may have failed because another one took the address first.
    const socket = await attempt(socketPath);
    if (socket !== null) return socket;
    if (typeof notStarted === 'string') return { notStarted };
  }
  return null;
}

// Whether a host told to quit has gone from its socket within `tries` pauses: a host of this build
// launched while it still answers would find the socket taken and leave (claimHostSocket).
export async function stopsAnswering(socketPath: string, tries = CONNECT_TRIES): Promise<boolean> {
  for (let tried = 0; tried < tries; tried += 1) {
    if (!(await canConnect(socketPath))) return true;
    await new Promise((resolve) => setTimeout(resolve, CONNECT_PAUSE_MS));
  }
  return !(await canConnect(socketPath));
}

// Whether a host starting may listen on the socket. Not while another host answers on it: taking the
// socket from a live one leaves what it runs (shells, worker screens' sessions) where no app can reach
// it, and the next start of each runs a second copy. `before` runs once the socket is this host's to
// take, before it is.
export async function claimHostSocket(platform: string, socket: string, before = (): void => undefined): Promise<boolean> {
  if (await canConnect(socket)) return false;
  before();
  prepareHostSocket(platform, socket);
  return true;
}

export function attempt(socketPath: string): Promise<net.Socket | null> {
  return new Promise((resolve) => {
    const socket = net.connect(socketPath);
    socket.once('connect', () => resolve(socket));
    socket.on('error', () => resolve(null));
  });
}

// How long a host's first answer may take, in greet.
const ANSWER_WAIT_MS = 5000;

// An app's hello on a host's socket. `taken` reads the host's first message and says whether the host took
// this app; answers the same, false for silence and for a close too, and then the socket is gone.
// `heard` gets every message after the first, and `closed` runs once a host that took the app goes.
export function greet<From>(socket: net.Socket, { taken, heard, closed }: { taken(first: From): boolean; heard(message: From): void; closed(): void }): Promise<boolean> {
  return new Promise((resolve) => {
    let answer: boolean | undefined;
    const settle = (isTaken: boolean): void => {
      if (answer !== undefined) return;
      answer = isTaken;
      clearTimeout(silence);
      if (!isTaken) socket.destroy();
      resolve(isTaken);
    };
    const silence = setTimeout(() => settle(false), ANSWER_WAIT_MS);
    socket.setEncoding('utf8');
    socket.on('data', lineReader<From>((message) => {
      if (answer === undefined) return settle(taken(message));
      if (answer) heard(message);
    }));
    socket.on('close', () => {
      settle(false);
      if (answer) closed();
    });
    socket.write(line({ type: 'hello' }));
  });
}

// What the host's socket does with each app that connects, here rather than in pane-host-entry.ts so
// the test drives the same wiring the host runs. `token` is the pipe's on Windows (paneHostAddress).
// The screen host's socket does the same with its own messages (screen-host-entry.ts).
type AppServer<To> = { receive(message: To): void; connect(answer: (message: { type: string }, sent?: () => void) => void, proof?: string): void; disconnect(): void };

export function acceptApps<To extends { type: string }>(server: AppServer<To>, token?: string): (socket: net.Socket) => void {
  let current: net.Socket | null = null;
  return (socket) => {
    socket.on('error', () => undefined);
    socket.setEncoding('utf8');
    socket.on('data', lineReader<To & { nonce?: string }>((message) => {
      if (socket === current) return server.receive(message);
      // Nothing is told before the app says hello: a Windows named pipe lets every user of the machine
      // open it for reading, and one that cannot write must hear no screen nor hold the host from the app.
      // Anything else first is not an app, and is let go rather than held open.
      if (message.type !== 'hello') return void socket.destroy();
      // One app at a time. An app that went has had its end closed by the kernel, so a second one
      // arriving while one is connected is a second Dashboard on the same user data: it is turned away
      // rather than taking what the host keeps for the first one out from under it. The pane host's app
      // then runs its shells itself; the screen host's refuses its worker screens (workers-decision-6).
      // The proof goes with a busy too: on Windows an unproven busy is an impostor's.
      const proof = token !== undefined && message.nonce !== undefined ? hostProof(token, message.nonce) : undefined;
      if (current !== null) {
        socket.end(line({ type: 'busy', proof }));
        return;
      }
      current = socket;
      server.connect((answer, sent) => socket.write(line(answer), sent), proof);
    }));
    socket.on('close', () => {
      if (current !== socket) return;
      current = null;
      server.disconnect();
    });
  };
}
