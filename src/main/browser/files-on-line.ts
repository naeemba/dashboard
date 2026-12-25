import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Refused } from '../../shared/app/bridge';
import { failureText } from '../../shared/errors/failure';
import type { SentFile } from '../line/browser-line';
import { dropOldFiles } from './browser-files';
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
// `folder`, which keeps such a file as long as the app does. The answer then names that file.
export async function fileHere(reply: SessionReply, out: string | null, folder: string): Promise<SessionReply> {
  if (reply.file === undefined) return reply;
  const { path: saved, content } = reply.file;
  const file = out ?? path.join(folder, path.basename(saved));
  try {
    if (out === null) {
      await mkdir(folder, { recursive: true, mode: 0o700 });
      await dropOldFiles(folder, Date.now());
    }
    await writeFile(file, Buffer.from(content, 'base64'));
  } catch (error: unknown) {
    return refused(`the app answered, and its file could not be written: ${failureText(error)}`);
  }
  return { ...reply, output: reply.output.replaceAll(saved, () => file) };
}
