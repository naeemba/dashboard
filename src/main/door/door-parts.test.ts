import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixCommandsOnly } from '../testing/windows-skips';
import { together } from './closed-files';
import { frame, frames, type Frame } from './frames';
import { sshWords } from './helper-remote';
import { configText, onlyAsked } from './outside-repository';
import { personAsked } from './person-asked';
import { answerOf, type Caller } from './run-outside';
import { httpLine } from './transport';

useGitTestEnvironment();

const all = async (pieces: Buffer[]): Promise<string[]> => (await Array.fromAsync(frames(Readable.from(pieces)))).map(({ kind, data }) => `${kind} ${data.toString()}`);

describe('frames', () => {
  it('come out whole, however they were cut', async () => {
    const bytes = Buffer.concat([frame('request', '{}'), frame('input', 'some'), frame('end')]);
    expect(await all([bytes])).toEqual(['request {}', 'input some', 'end ']);
    expect(await all([...bytes].map((byte) => Buffer.from([byte])))).toEqual(['request {}', 'input some', 'end ']);
  });

  it('refuse what is none, and one too long to keep', async () => {
    await expect(all([Buffer.from('GET / HTTP/1.1')])).rejects.toThrow('not in the form');
    await expect(all([Buffer.from([1, 255, 255, 255, 255])])).rejects.toThrow('not in the form');
  });
});

const hash = 'a'.repeat(40);

describe('what git may say to its helper for http', () => {
  it.each([
    ['capabilities', 'pass'], ['option progress true', 'pass'], ['option pushcert true', 'unsupported'], ['list', 'reads'], ['list for-push', 'writes'],
    [`option cas refs/heads/one:${hash}`, 'pass'], [`option cas "refs/heads/caf\\303\\251:${hash}"`, 'pass'], [`option cas "refs/heads/a\\"b:${hash}"`, 'pass'], [`push +${hash}:refs/heads/one`, 'writes'], ['push :refs/heads/one', 'writes'], ['stateless-connect git-upload-pack', 'reads'],
  ])('%s', (line, said) => expect(httpLine(line)).toBe(said));

  it.each(['option cas refs/heads/one:abcd', `option cas refs/heads/one:abcd:${hash}`, `push ${hash}:refs/heads/one:refs/heads/two`, 'option cas refs/heads/one:HEAD^{/secret}', 'option cas "refs/heads/one:abcd"', `option cas "refs/heads/one\\072HEAD:${hash}"`, `option cas "refs/heads/one\\\\303:${hash}"`, `option cas "refs/heads/one:${hash}"x`, 'get https://forge/file /home/person/.bashrc', `push refs/heads/one:refs/heads/one`, `fetch ${hash} refs/heads/one`, 'stateless-connect git-upload-archive', 'connect git-receive-pack'])(
    '%s is refused', (line) => expect(httpLine(line)).toHaveProperty('refused'),
  );
});

describe('what git gives to ssh', () => {
  it.each([
    [['-o', 'SendEnv=GIT_PROTOCOL', '-p', '2222', 'git@forge', 'git-upload-pack \'/a/it\'\\\'\'s\'\\!\'b\''], { at: { host: 'git@forge', port: '2222', path: '/a/it\'s!b' }, service: 'git-upload-pack' }],
    [['-4', 'forge', 'git-receive-pack \'~a/b\''], { at: { host: 'forge', port: null, path: '~a/b' }, service: 'git-receive-pack' }],
    [['-G', 'forge'], null], [['forge', 'id'], null], [['forge', 'git-upload-pack \'a\'', 'more'], null],
  ])('%j', (words, expected) => expect(sshWords(words)).toEqual(expected));
});

describe('settings for the repository outside', () => {
  it('are written as git reads them', () => {
    expect(configText([{ key: 'url.git@a:.insteadof', value: 'https://a/' }, { key: 'core.askpass', value: 'say "\\"\n[core]' }, { key: 'http.sslverify', value: null }]))
      .toBe('[url "git@a:"]\n\tinsteadof = "https://a/"\n[core]\n\taskpass = "say \\"\\\\\\"\\n[core]"\n[http]\n\tsslverify\n');
  });

  it('never let git write the stored passwords', () => {
    expect(onlyAsked({ key: 'credential.helper', value: 'store --file ~/x' }).value).toBe('!f() { test "$1" != get || git credential-store --file ~/x get; }; f');
    for (const value of ['cache', '!gh auth git-credential', 'storekeeper', '']) expect(onlyAsked({ key: 'credential.https://a.helper', value }).value).toBe(value);
  });
});

describe('closed files changed on two sides', () => {
  const tree = (...files: string[]): Map<string, { mode: string; blob: string }> => new Map(files.map((file) => [file.split('=')[0], { mode: '100644', blob: file.split('=')[1] }]));

  it('take what each side changed', () => {
    expect(together(tree('a=1', 'b=1', 'c=1'), tree('a=2', 'b=1', 'c=1'), tree('a=1', 'b=2', 'd=1'))).toEqual(tree('a=2', 'b=2', 'd=1'));
    expect(together(tree('a=1'), tree('a=2'), tree('a=2'))).toEqual(tree('a=2'));
  });

  it('are the person\'s to put together when both changed one', () => {
    expect(together(tree('a=1'), tree('a=2'), tree('a=3'))).toEqual({ both: 'a' });
  });
});

describe('a question of the app\'s to the person', () => {
  const question = { title: 'Let it?', description: 'lines', command: 'git merge x', yes: 'Yes' };
  const caller = (gone: Promise<void> = new Promise(() => undefined)): Caller => ({ gone, incoming: frames(Readable.from([])) as AsyncGenerator<Frame, undefined>, outgoing: process.stdout });

  it('is asked once for two who wait', async () => {
    const answer = Promise.withResolvers<boolean>();
    const ask = vi.fn(() => answer.promise);
    const { ask: asked } = personAsked({ ask, tell: vi.fn() });
    const both = [asked(question, caller()), asked(question, caller())];
    answer.resolve(true);
    expect(await Promise.all(both)).toEqual([true, true]);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('keeps an answer nobody waited for, once', async () => {
    const answers = [Promise.withResolvers<boolean>(), Promise.withResolvers<boolean>()];
    const ask = vi.fn(() => (answers[ask.mock.calls.length - 1] ?? answers[1]).promise);
    const tell = vi.fn();
    const { ask: asked, remember } = personAsked({ ask, tell });
    expect(await asked(question, caller(Promise.resolve()))).toBeUndefined();
    answers[0].resolve(true);
    await vi.waitFor(() => expect(tell).toHaveBeenCalledWith(expect.stringContaining('said yes to this')));
    expect(await asked(question, caller())).toBe(true);
    answers[1].resolve(false);
    expect(await asked(question, caller())).toBe(false);
    // One given while the agent was stopped, and other lines under the same command.
    remember(question, true);
    expect(await asked({ ...question, description: 'other lines' }, caller())).toBe(false);
    expect(await asked(question, caller())).toBe(true);
  });
});

posixCommandsOnly('gives up on a git that waits for an index an agent made a pipe of', async () => {
  const folder = temporaryFolder('pipe-');
  git(folder, 'init', '--quiet');
  execFileSync('mkfifo', [path.join(folder, '.git/index')]);
  await expect(answerOf('git', ['ls-files'], { cwd: folder, environment: { PATH: process.env.PATH ?? '' }, timeout: 300 })).rejects.toMatchObject({ killed: true });
});
