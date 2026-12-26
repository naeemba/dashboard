import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { isRecord } from '../../../shared/app/is-record';
import { failureText } from '../../../shared/errors/failure';

// JSON-RPC over an agent's stdin and stdout, one message per line. Ours and not the kit's: its client
// drops a line that is no message without a word, and closes when the agent answers with the other
// version (agents-decision-1).

// The agent answered with an error. `code` is JSON-RPC's or ACP's: -32002 says the session is
// not there, and signInNeeded reads -32000.
export class AgentRefusal extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
    this.name = 'AgentRefusal';
  }
}

const SIGN_IN_NEEDED = -32000;
// The code alone does not say it: an agent may send it with a reason no sign-in mends, such as that its makers
// do not offer it in the person's country, and that reason is what the person has to read. The words are the
// protocol kit's (`RequestError.authRequired`), which puts a reason of the agent's own after a colon.
export function signInNeeded(error: unknown): { reason: string } | null {
  if (!(error instanceof AgentRefusal) || error.code !== SIGN_IN_NEEDED) return null;
  const words = /^authentication required(?:\.?$|:(.*)$)/is.exec(error.message.trim());
  return words && { reason: (words[1] ?? '').trim() };
}

export type IncomingRequest = {
  id: unknown;
  method: string;
  params: unknown;
  answer(result: unknown): void;
  refuse(code: number, message: string): void;
};

type LineHandlers = {
  request(request: IncomingRequest): void;
  notification(method: string, params: unknown): void;
  unreadable(line: string): void;
  ended(reason: string): void;
};

type MessageLine = {
  // `read` and `refused` run the moment the answer arrives, before the line after it is read. What a
  // promise's `then` does comes later, and an update sent right behind the answer would overtake it.
  request<Answer>(method: string, params: unknown, read: (result: unknown) => Answer, refused?: (refusal: AgentRefusal) => Answer): Promise<Answer>;
  notify(method: string, params: unknown): void;
};

type Waiting = { answered(message: Record<string, unknown>): void; reject(error: Error): void };

// A line that never ends would otherwise fill the memory. Far above a message with a few images in it.
const LONGEST_LINE = 64 * 1024 * 1024;
// A command the agent left running can hold its stdout open for hours, and `close` waits for that.
const AFTER_EXIT_MS = 1000;
const COMPLAINT_LENGTH = 2000;

// Takes the child right after its spawn, or its end could be missed.
export function messageLine(child: ChildProcessWithoutNullStreams, handlers: LineHandlers): MessageLine {
  const waiting = new Map<unknown, Waiting>();
  let nextId = 1;
  let rest = '';
  let complaints = '';
  let ended: string | undefined;

  const send = (message: Record<string, unknown>): void => {
    if (ended === undefined) child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  };

  function receive(line: string): void {
    if (line.trim() === '') return;
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      return handlers.unreadable(line);
    }
    if (!isRecord(message)) return handlers.unreadable(line);
    const { id, method, params } = message;
    if (typeof method === 'string') {
      if (id === undefined) return handlers.notification(method, params);
      return handlers.request({
        id, method, params,
        answer: (result) => send({ id, result }),
        refuse: (code, text) => send({ id, error: { code, message: text } }),
      });
    }
    const request = waiting.get(id);
    if (request === undefined) return handlers.unreadable(line);
    waiting.delete(id);
    request.answered(message);
  }

  function finish(reason: string): void {
    if (ended !== undefined) return;
    const last = rest;
    rest = '';
    receive(last);
    ended = reason;
    for (const request of waiting.values()) request.reject(new Error(`The agent ended (${ended})`));
    waiting.clear();
    handlers.ended(ended);
  }

  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (text: string) => {
    // What the agent left running can still print here, and nobody waits for an answer to that.
    if (ended !== undefined) return;
    // Not readline: it also ends a line at U+2028, which JSON may hold as it is.
    const lines = text.split('\n');
    lines[0] = rest + lines[0];
    rest = lines.pop() ?? '';
    lines.forEach(receive);
    if (rest.length > LONGEST_LINE) {
      handlers.unreadable(rest);
      rest = '';
    }
  });
  // Read even when nobody wants it: a full pipe stops the agent.
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (text: string) => { complaints = (complaints + text).slice(-COMPLAINT_LENGTH); });
  // Writing to an agent that is gone. Its end is told by `close`.
  child.stdin.on('error', () => undefined);

  const ending = (code: number | null, signal: string | null): string => {
    if (signal !== null) return signal;
    const complaint = code === 0 ? undefined : complaints.trim().split('\n').at(-1);
    return complaint ? `exit code ${code}: ${complaint}` : `exit code ${code}`;
  };
  child.on('error', (error) => { if (child.pid === undefined) finish(failureText(error)); });
  child.once('exit', (code, signal) => { setTimeout(() => finish(ending(code, signal)), AFTER_EXIT_MS).unref(); });
  child.once('close', (code, signal) => finish(ending(code, signal)));

  return {
    request: (method, params, read, refused) => new Promise((resolve, reject) => {
      if (ended !== undefined) return reject(new Error(`The agent ended (${ended})`));
      const id = nextId++;
      waiting.set(id, {
        reject,
        answered: ({ result, error }) => {
          try {
            if (error === undefined) return resolve(read(result));
            const refusal = refusalOf(error);
            if (refused === undefined) return reject(refusal);
            resolve(refused(refusal));
          } catch (thrown) {
            reject(thrown);
          }
        },
      });
      send({ id, method, params });
    }),
    notify: (method, params) => send({ method, params }),
  };
}

function refusalOf(error: unknown): AgentRefusal {
  const { code, message } = isRecord(error) ? error : {};
  return new AgentRefusal(typeof code === 'number' ? code : 0, typeof message === 'string' ? message : 'The agent gave no reason');
}
