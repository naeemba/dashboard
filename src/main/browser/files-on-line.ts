import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import type { SentFile } from '../line/browser-line';
import { refused, type SessionReply } from '../workers/session-cli';

// The browser command's half of the files that go over the line of an agent in the sandbox (browser-line.ts says
// why they do).

export function sentFiles(files: readonly string[]): { files: SentFile[] } | Refused {
  try {
    return { files: files.map((file) => ({ name: path.basename(file), content: readFileSync(file).toString('base64') })) };
  } catch (error: unknown) {
    return { refused: failureText(error) };
  }
}

// What the app saved, written where this command can write: to `out`, which the person or the agent named, else in
// `folder`. The answer then names that file.
export function fileHere(reply: SessionReply, out: string | null, folder: string): SessionReply {
  if (reply.file === undefined) return reply;
  const { path: saved, content } = reply.file;
  const file = out ?? path.join(folder, path.basename(saved));
  try {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(content, 'base64'));
  } catch (error: unknown) {
    return refused(`the app answered, and its file could not be written: ${failureText(error)}`);
  }
  return { ...reply, output: reply.output.replaceAll(saved, file) };
}
