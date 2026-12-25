import type net from 'node:net';
import { failureText } from '../../shared/errors/failure';
import { ACCEPTANCE_TIMEOUT, awaitAcceptance, unacceptedLine } from './app-handshake';
import type { SessionReply, SessionRequest } from './session-cli';

// What ends a request: one line. JSON.stringify writes a newline inside a string as `\n`, so the first
// real one is the end of the request. Not the command closing its side, which is what said it before:
// a Windows named pipe does not stay half open, so closing one side closed both, and the answer was
// written into a pipe nobody was reading — every `pane` command came back with an empty reply.
export const REQUEST_END = '\n';

// A command's request and the app's answer, over any connection. `ready` is the event that says it can be written to.
export function askOver(connection: net.Socket, ready: 'connect' | 'secureConnect', request: SessionRequest, acceptanceTimeout = ACCEPTANCE_TIMEOUT): Promise<SessionReply> {
  return new Promise((resolve) => {
    let text = '';
    connection.once(ready, () => connection.write(JSON.stringify(request) + REQUEST_END));
    awaitAcceptance(connection, acceptanceTimeout, () => resolve({ ok: false, output: unacceptedLine(acceptanceTimeout) }));
    connection.setEncoding('utf8');
    connection.on('data', (chunk: string) => { text += chunk; });
    connection.on('end', () => {
      try {
        resolve(JSON.parse(text) as SessionReply);
      } catch {
        resolve({ ok: false, output: 'the app answered with something that was not a reply' });
      }
    });
    connection.on('error', (error) => {
      resolve({ ok: false, output: `the running Dashboard stopped answering: ${failureText(error)}` });
    });
  });
}
