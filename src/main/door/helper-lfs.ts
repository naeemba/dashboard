import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { open } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { failureText } from '../../shared/errors/failure';
import { LFS_SERVER, sshPlace } from './address';
import { callApp } from './call-app';
import type { DoorRequest } from './door-protocol';
import { writeTo } from './frames';
import type { RealGit } from './real-git';

// What the agent's git-lfs starts in the place of its own way to a server (lfs-outside.ts). It names one file at a
// time by its hash, a line of JSON each way: https://github.com/git-lfs/git-lfs/blob/main/docs/custom-transfers.md

type Lfs = Extract<DoorRequest, { type: 'lfs' }>;
type Asked =
  | { event: 'init'; operation: Lfs['operation']; remote: string }
  | { event: 'upload'; oid: string; size: number; path: string }
  | { event: 'download'; oid: string; size: number }
  | { event: 'terminate' };

// The servers for Git LFS that a file of settings names. The last of a name counts, as for git.
function serversIn(git: RealGit, ...file: string[]): Map<string, string> | null {
  const found = git.tryAnswer('config', ...file, '-z', '--get-regexp', LFS_SERVER.source);
  return found === null ? null : new Map(found.split('\0').filter(Boolean).map((entry) => [entry.slice(0, entry.indexOf('\n')), entry.slice(entry.indexOf('\n') + 1)]));
}

// What git-lfs reads after git's own settings: the file, or where there is none the one in git.
function committedServers(git: RealGit): [string, string][] {
  const top = git.tryAnswer('rev-parse', '--show-toplevel');
  const file = path.join(top ?? '', '.lfsconfig');
  const named = top !== null && existsSync(file) ? serversIn(git, '--file', file) : serversIn(git, '--blob', ':.lfsconfig') ?? serversIn(git, '--blob', 'HEAD:.lfsconfig');
  // git-lfs takes this one from git's own settings only.
  return [...named ?? []].filter(([name]) => !name.endsWith('.lfspushurl'));
}

// The server git-lfs would go to, by its own rules: one that a setting names, or the remote's own.
export function lfsPlace(git: RealGit, operation: Lfs['operation'], remote: string): Pick<Lfs, 'at' | 'isServer'> {
  const named = new Map([...committedServers(git), ...serversIn(git) ?? []]);
  const isPush = operation === 'upload';
  const names = [...(isPush ? ['lfs.pushurl'] : []), 'lfs.url', ...(isPush ? [`remote.${remote}.lfspushurl`] : []), `remote.${remote}.lfsurl`];
  const server = names.map((name) => named.get(name)).find((one) => one !== undefined);
  const pushedTo = server === undefined && isPush ? git.tryAnswer('remote', 'get-url', '--push', '--all', remote)?.split('\n').at(-1) : undefined;
  // After the person's `insteadOf`, which `get-url` has followed.
  const address = pushedTo ?? git.answer('ls-remote', '--get-url', server ?? remote);
  return { at: sshPlace(address) ?? address, isServer: server !== undefined };
}

// Beside the files git-lfs keeps, as it moves a new one there by its name.
function folderFor(git: RealGit): string {
  const folder = path.resolve(git.answer('rev-parse', '--path-format=absolute', '--git-common-dir'), git.tryAnswer('config', '--type=path', '--get', 'lfs.storage') ?? 'lfs', 'tmp');
  mkdirSync(folder, { recursive: true });
  return folder;
}

// What went wrong, without what git-lfs says of its log, which is gone with the repository outside.
const reasonIn = (said: string): string => said.split('\n').filter((line) => line !== '' && !line.startsWith('Downloading ') && !/^(Errors logged to|Use `git lfs logs)/.test(line)).join(' ') || 'Git LFS failed, and did not say why';

async function carry(door: string, request: Lfs, file: string): Promise<void> {
  let said = '';
  const isPush = request.operation === 'upload';
  const opened = await open(file, isPush ? 'r' : 'wx');
  try {
    const app = await callApp(door, request, {
      output: async (data) => { if (!isPush) await opened.writeFile(data); },
      error: async (data) => { said += data.toString(); },
    });
    if (isPush) {
      for await (const piece of opened.createReadStream({ autoClose: false }) as AsyncIterable<Buffer>) {
        if (!(await app.say(piece))) break;
      }
    }
    app.end();
    const reply = await app.reply;
    if ('refused' in reply) throw new Error(reply.refused);
    if (reply.code !== 0) throw new Error(reasonIn(said));
  } catch (error: unknown) {
    if (!isPush) rmSync(file, { force: true });
    throw error;
  } finally {
    await opened.close();
  }
}

export async function runLfs(door: string, git: RealGit): Promise<number> {
  const answer = (one: object): Promise<void> => writeTo(process.stdout, `${JSON.stringify(one)}\n`);
  let goal: (ReturnType<typeof lfsPlace> & { folder: string }) | null = null;
  for await (const line of createInterface({ input: process.stdin })) {
    const asked = JSON.parse(line) as Asked;
    if (asked.event === 'terminate') break;
    const oid = 'oid' in asked ? { event: 'complete', oid: asked.oid } : {};
    try {
      if (asked.event === 'init') {
        goal = { ...lfsPlace(git, asked.operation, asked.remote), folder: asked.operation === 'download' ? folderFor(git) : '' };
        await answer({});
        continue;
      }
      if (goal === null) throw new Error('git-lfs named a file before it said where to');
      const { folder, at, isServer } = goal;
      // Not by this process's id, which another sandbox gives again.
      const file = asked.event === 'upload' ? asked.path : path.join(folder, `${asked.oid}-${randomUUID()}`);
      await carry(door, { type: 'lfs', operation: asked.event, at, isServer, oid: asked.oid, size: asked.size }, file);
      await answer({ ...oid, ...(asked.event === 'download' && { path: file }) });
    } catch (error: unknown) {
      // The one way to say it: git-lfs keeps what comes on the error output for itself.
      await answer({ ...oid, error: { code: 1, message: failureText(error) } });
    }
  }
  return 0;
}
