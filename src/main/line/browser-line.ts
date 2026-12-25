import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { isRecord } from '../../shared/app/is-record';
import type { SessionReply, SessionRequest } from '../workers/session-cli';

// The files of the browser command, for an agent in the sandbox: what they hold goes over the line, both
// ways. The app opens no path the agent names: a link there would lead it to a file the sandbox hides. And
// the agent does not see the app's folder, where a picture is saved.

export type SentFile = { name: string; content: string };

const isSent = (value: unknown): value is SentFile => isRecord(value) && typeof value.name === 'string' && typeof value.content === 'string';

// The verbs that save a file. The first line of their answer is the app's own, the path of a picture or how long
// a script's answer was and its file. Any other verb's can hold an address the agent wrote.
const SAVING_VERBS: readonly unknown[] = ['screenshot', 'eval'];

function savedFile(output: string, folder: string): string | undefined {
  const [line] = output.split('\n');
  const start = line.indexOf(folder + path.sep);
  if (start === -1) return undefined;
  const file = line.slice(start);
  return path.dirname(file) === folder ? file : undefined;
}

// `folder` is the browser's own (browserFileFolder), cleared of what is a day old at each save.
export async function browserOnLine(request: SessionRequest, folder: string, answer: (request: SessionRequest) => Promise<SessionReply>): Promise<SessionReply> {
  const [word, pane, json, project] = request.args;
  const { files, out, ...command } = JSON.parse(json) as Record<string, unknown>;
  const sent: string[] = [];
  if (Array.isArray(files) && files.length > 0) {
    if (!files.every(isSent)) return { ok: false, output: 'the files to upload were not sent as the app reads them' };
    // A folder for each, as a site is told a file's name.
    for (const { name, content } of files) {
      const own = path.join(folder, `sent-${randomUUID()}`);
      await mkdir(own, { recursive: true, mode: 0o700 });
      const file = path.join(own, path.basename(name.replaceAll('\\', '/')) || 'file');
      await writeFile(file, Buffer.from(content, 'base64'), { mode: 0o600, flag: 'wx' });
      sent.push(file);
    }
  }
  const saved = typeof out === 'string' ? path.join(folder, `out-${randomUUID()}`) : null;
  if (saved !== null) await mkdir(folder, { recursive: true, mode: 0o700 });
  const reply = await answer({ ...request, args: [word, pane, JSON.stringify({ ...command, ...(files !== undefined && { files: sent }), ...(out !== undefined && { out: saved }) }), project] });
  const file = reply.ok && SAVING_VERBS.includes(command.verb) ? savedFile(reply.output, folder) : undefined;
  if (file === undefined) return reply;
  return { ...reply, file: { path: file, content: (await readFile(file)).toString('base64') } };
}
