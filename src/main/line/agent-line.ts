import { createHmac, randomBytes } from 'node:crypto';
import type net from 'node:net';
import tls from 'node:tls';
import { isRecord } from '../../shared/app/is-record';
import type { KeptValue } from '../records/state';
import { answerConnection } from '../workers/session-socket';
import type { SessionReply, SessionRequest } from '../workers/session-cli';
import { LINE_HOST, LINE_TLS, lineWords } from './line-words';

// The app's end of the line an agent of the runner's asks it on (docs/command/README.md#from-the-sandbox):
// a port of this machine only, since the sandbox hides the session socket.
//
// Any program on the machine can connect to a port, and can listen on this one while the app is closed. So
// both ends prove that they have the session's secret, and neither sends it (TLS with a pre-shared key).

// An upload's files come in one request.
const LONGEST_REQUEST = 100 * 1024 * 1024;

type Kept = { key: string; port: number };
const isKept = (value: unknown): value is Kept => isRecord(value) && typeof value.key === 'string' && value.key.length === 64 && Number.isInteger(value.port);

export type AgentLinePorts = {
  // Where the key and the port stay: the records, which no agent sees. An agent outlives the app, and what
  // its environment says of the line cannot be changed while it runs.
  kept: KeptValue;
  version: string;
  // Whether an agent has the session now. The secret of any other opens nothing.
  holds(session: string): boolean;
  answer(session: string, request: SessionRequest): Promise<SessionReply>;
  failed(error: Error): void;
};

export function agentLine({ kept, version, holds, answer, failed }: AgentLinePorts) {
  const read = kept.read();
  const { key, port } = isKept(read) ? read : { key: randomBytes(32).toString('hex'), port: 0 };
  const secretOf = (session: string): Buffer => createHmac('sha256', Buffer.from(key, 'hex')).update(session).digest();
  const sessions = new WeakMap<net.Socket, string>();
  const server = tls.createServer({
    ...LINE_TLS,
    pskCallback(socket, session) {
      if (!holds(session)) return null;
      sessions.set(socket, session);
      return secretOf(session);
    },
  }, (connection) => {
    const session = sessions.get(connection);
    if (session === undefined) connection.destroy();
    else answerConnection(connection, version, (request) => answer(session, request), LONGEST_REQUEST);
  });
  const listening = new Promise<number>((resolve) => {
    let isKeptPort = port !== 0;
    server.on('error', (error) => {
      // Another program has the kept port, so agents from before this launch no longer reach the app.
      if (isKeptPort) {
        isKeptPort = false;
        server.listen(0, LINE_HOST);
      } else {
        failed(error);
        resolve(0);
      }
    });
    server.on('listening', () => {
      isKeptPort = false;
      const { port: found } = server.address() as net.AddressInfo;
      kept.write({ key, port: found });
      resolve(found);
    });
  });
  server.listen(port, LINE_HOST);

  return {
    // What a start of the session's agent is given: the address its sandbox leaves open, and the words for its
    // environment. Null when the app could not listen.
    async for(session: string): Promise<{ address: string; words: string } | null> {
      const found = await listening;
      return found === 0 ? null : { address: `${LINE_HOST}:${found}`, words: lineWords({ port: found, session, secret: secretOf(session) }) };
    },
    close: (): void => { server.close(); },
  };
}
export type AgentLine = ReturnType<typeof agentLine>;
