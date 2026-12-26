import { once } from 'node:events';
import net from 'node:net';
import { socketIn, type DoorReply, type DoorRequest } from './door-protocol';
import { frame, frames, writeTo } from './frames';

// The helper's side of the door, in the sandbox.

export type Call = {
  // For the program that runs outside.
  // False once the app has answered, as it reads nothing more then.
  say(data: Buffer): Promise<boolean>;
  end(): void;
  reply: Promise<DoorReply>;
};

// Where what the program outside says goes: to this one's own output, unless the caller takes it.
type Sinks = { output?: (data: Buffer) => Promise<void>; error?: (data: Buffer) => Promise<void> };

export async function callApp(door: string, request: DoorRequest, { output = (data) => writeTo(process.stdout, data), error = (data) => writeTo(process.stderr, data) }: Sinks = {}): Promise<Call> {
  const socket = net.connect(socketIn(door));
  await once(socket, 'connect');
  // The app went: the read below ends, and that is the answer.
  socket.on('error', () => undefined);
  // A refusal can come while this still sends, and closes the socket: the reply says why, not the failed send.
  const send = (data: Buffer): Promise<void> => writeTo(socket, data).catch(() => undefined);
  void send(frame('request', JSON.stringify(request)));
  const reply = (async (): Promise<DoorReply> => {
    for await (const { kind, data } of frames(socket)) {
      if (kind === 'output') await output(data);
      if (kind === 'error') await error(data);
      if (kind === 'reply') return JSON.parse(data.toString()) as DoorReply;
    }
    return { refused: 'Dashboard stopped answering' };
  })();
  return { say: (data) => send(frame('input', data)).then(() => !socket.destroyed), end: () => void send(frame('end')), reply };
}

// One line for a refusal, whatever it is about.
export async function codeOf(reply: DoorReply, program: 'git' | 'gh' | 'glab'): Promise<number> {
  if ('code' in reply) return reply.code;
  await writeTo(process.stderr, `${program}: ${reply.refused}.\n`.replace(/\.\.\n$/, '.\n'));
  return 1;
}
