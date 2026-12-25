import { once } from 'node:events';
import net from 'node:net';
import { socketIn, type DoorReply, type DoorRequest } from './door-protocol';
import { frame, frames } from './frames';

// The helper's side of the door, in the sandbox.

export type Call = {
  // For the program that runs outside.
  say(data: Buffer): Promise<void>;
  end(): void;
  reply: Promise<DoorReply>;
};

export async function callApp(door: string, request: DoorRequest, output: (data: Buffer) => Promise<void> = (data) => write(process.stdout, data)): Promise<Call> {
  const socket = net.connect(socketIn(door));
  await once(socket, 'connect');
  // The app went: the read below ends, and that is the answer.
  socket.on('error', () => undefined);
  const send = async (data: Buffer): Promise<void> => { if (!socket.destroyed && !socket.write(data)) await Promise.race([once(socket, 'drain'), once(socket, 'close')]); };
  void send(frame('request', JSON.stringify(request)));
  const reply = (async (): Promise<DoorReply> => {
    for await (const { kind, data } of frames(socket)) {
      if (kind === 'output') await output(data);
      if (kind === 'error') await write(process.stderr, data);
      if (kind === 'reply') return JSON.parse(data.toString()) as DoorReply;
    }
    return { refused: 'Dashboard stopped answering' };
  })();
  return { say: (data) => send(frame('input', data)), end: () => void send(frame('end')), reply };
}

export async function write(stream: NodeJS.WriteStream, data: Buffer | string): Promise<void> {
  if (!stream.write(data)) await once(stream, 'drain');
}

// One line for a refusal, whatever it is about.
export async function codeOf(reply: DoorReply, program: 'git' | 'gh'): Promise<number> {
  if ('code' in reply) return reply.code;
  await write(process.stderr, `${program}: ${reply.refused}.\n`.replace(/\.\.\n$/, '.\n'));
  return 1;
}
