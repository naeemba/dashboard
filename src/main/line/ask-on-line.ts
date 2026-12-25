import http from 'node:http';
import net from 'node:net';
import tls from 'node:tls';
import { askOver } from '../workers/ask-over';
import { refused, type SessionReply, type SessionRequest } from '../workers/session-cli';
import { LINE_HOST, LINE_TLS, type LineEnd } from './line-words';

// The command's end of the line, inside the sandbox. It never starts the app: an app started from in there
// would run in the sandbox itself.

export const APP_IS_CLOSED = 'The Dashboard app is closed, or does not listen where this session was told it does. Go on without it,'
  + ' and say in your last message what you could not do.';

const direct = (port: number): Promise<net.Socket | null> => new Promise((resolve) => {
  const socket = net.connect(port, LINE_HOST);
  socket.once('connect', () => resolve(socket));
  socket.once('error', () => resolve(null));
});

// Asked by hand: the sandbox tells programs not to use its proxy for this machine's own addresses.
const throughProxy = (port: number, proxy: string): Promise<net.Socket | null> => new Promise((resolve) => {
  const { hostname, port: proxyPort, username, password } = new URL(proxy);
  const headers = username === '' ? {} : { 'proxy-authorization': `Basic ${Buffer.from(`${decodeURIComponent(username)}:${decodeURIComponent(password)}`).toString('base64')}` };
  http.request({ host: hostname, port: proxyPort, method: 'CONNECT', path: `${LINE_HOST}:${port}`, headers })
    .once('connect', ({ statusCode }, socket) => {
      if (statusCode === 200) resolve(socket as net.Socket);
      else {
        socket.destroy();
        resolve(null);
      }
    })
    .once('response', () => resolve(null))
    .once('error', () => resolve(null))
    .end();
});

// `proxy` is HTTP_PROXY's value. With a network of its own, the sandbox leaves nothing else to go through.
export async function askOnLine(end: LineEnd | null, request: SessionRequest, proxy: string | undefined): Promise<SessionReply> {
  if (end === null) return refused(APP_IS_CLOSED);
  const { port, session, secret } = end;
  const socket = await direct(port) ?? (proxy ? await throughProxy(port, proxy) : null);
  if (socket === null) return refused(APP_IS_CLOSED);
  const connection = tls.connect({
    ...LINE_TLS, socket, pskCallback: () => ({ identity: session, psk: secret }),
    // There is no certificate: the secret has proved who answers.
    checkServerIdentity: () => undefined,
  });
  return askOver(connection, 'secureConnect', request);
}
