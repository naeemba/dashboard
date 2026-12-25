import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readdirSync, readFileSync, readlinkSync, rmSync, statSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { write } from '../sandbox/sandbox-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesSuite } from '../testing/windows-skips';
import { planOf, putBack, shownChanges, type Room } from './closed-files';

useGitTestEnvironment();

const NAMES = ['settings.json', 'rules', 'nested/deep.json'];

function makePlace() {
  const [folder, own] = [temporaryFolder('closed-'), temporaryFolder('own-')];
  for (const name of ['settings.json', 'rules/one.md', 'nested/deep.json']) write(path.join(folder, name), 'agreed\n');
  const files = new Map(['settings.json', 'rules/one.md', 'nested/deep.json'].map((name) => [name, { mode: '100644', text: Buffer.from('agreed\n') }]));
  return {
    folder, own, at: (name: string) => path.join(folder, name),
    back: (room?: Room) => putBack(folder, NAMES, files, own, room),
    isRight: () => ['settings.json', 'rules/one.md', 'nested/deep.json'].every((name) => readFileSync(path.join(folder, name), 'utf8') === 'agreed\n'),
  };
}

// No agent runs in a sandbox on Windows, so nothing is put back there.
posixModesSuite('files put back once the agent is gone', () => {
  it('trade places with a folder and a file, and what stood there is set aside', () => {
    const { own, at, back, isRight } = makePlace();
    rmSync(at('settings.json'));
    write(at('settings.json/mine'), 'mine\n');
    rmSync(at('rules'), { recursive: true });
    writeFileSync(at('rules'), 'mine\n');
    expect(back().map(({ isBack }) => isBack)).toEqual([true, true, true, true]);
    expect(isRight()).toBe(true);
    expect(readdirSync(path.join(own, 'aside'))).toHaveLength(2);
  });

  it('are reached through folders the agent closed', () => {
    const { folder, at, back, isRight } = makePlace();
    writeFileSync(at('nested/deep.json'), 'mine\n');
    for (const closed of [at('nested'), at('rules'), folder]) chmodSync(closed, 0);
    expect(back()).toEqual([{ description: expect.stringMatching(/^nested\/deep\.json: .*aside/) as string, isBack: true }]);
    expect(isRight()).toBe(true);
  });

  it('are put where a link stood, and nothing behind it is changed', () => {
    const { at, back, isRight } = makePlace();
    const elsewhere = temporaryFolder('elsewhere-');
    write(path.join(elsewhere, 'deep.json'), 'agreed\n');
    chmodSync(path.join(elsewhere, 'deep.json'), 0o400);
    rmSync(at('nested'), { recursive: true });
    symlinkSync(elsewhere, at('nested'));
    back();
    expect(isRight()).toBe(true);
    expect(readdirSync(elsewhere)).toEqual(['deep.json']);
    expect(statSync(path.join(elsewhere, 'deep.json')).mode & 0o777).toBe(0o400);
  });

  it('are told of one by one where that fails, and the others are put back', () => {
    const { at, back } = makePlace();
    rmSync(at('nested'), { recursive: true });
    writeFileSync(at('nested'), 'mine\n');
    rmSync(at('rules/one.md'));
    expect(back()).toEqual([
      { description: 'rules/one.md: nothing was there', isBack: true },
      { description: expect.stringContaining('nested/deep.json: nothing was there: ') as string, isBack: false },
    ]);
    expect(readFileSync(at('rules/one.md'), 'utf8')).toBe('agreed\n');
  });

  it('are left as they are when what stands there cannot be kept', () => {
    const { own, at, back } = makePlace();
    writeFileSync(path.join(own, 'aside'), '');
    rmSync(at('settings.json'));
    mkdirSync(at('settings.json'));
    writeFileSync(at('settings.json/mine'), 'mine\n');
    expect(back().map(({ description, isBack }) => [description.split(':')[0], isBack])).toEqual([['settings.json/mine', false], ['settings.json', false]]);
    expect(readFileSync(at('settings.json/mine'), 'utf8')).toBe('mine\n');
  });

  it('are put back beside one that cannot be kept, which is told of by its own name', () => {
    const { at, back, isRight } = makePlace();
    writeFileSync(at('rules/one.md'), 'mine\n');
    writeFileSync(at('rules/large'), '');
    truncateSync(at('rules/large'), 1000);
    expect(back({ files: 10, bytes: 100 })).toEqual([
      { description: expect.stringMatching(/^rules\/large: too much/) as string, isBack: false },
      { description: expect.stringMatching(/^rules\/one\.md: .*aside/) as string, isBack: true },
    ]);
    expect(isRight()).toBe(true);
    expect(statSync(at('rules/large')).size).toBe(1000);
  });

  it('are put back first under every name, however many others stand under the first', () => {
    const { at, back, isRight } = makePlace();
    writeFileSync(at('nested/deep.json'), 'mine\n');
    for (let one = 0; one < 5; one += 1) writeFileSync(at(`rules/${one}`), '');
    expect(back({ files: 3, bytes: 5 }).filter(({ isBack }) => !isBack)).toEqual([{ description: expect.stringMatching(/^rules: more files/) as string, isBack: false }]);
    expect(isRight()).toBe(true);
  });

  it('are told of beside no more lines than files are looked at, when none of the others can be kept', () => {
    const { at, back } = makePlace();
    for (let one = 0; one < 5; one += 1) writeFileSync(at(`rules/${one}`), 'mine\n');
    const told = back({ files: 3, bytes: 0 }).map(({ description }) => description);
    expect(told).toHaveLength(4);
    expect(told[3]).toMatch(/^rules: more files/);
  });

  it('are put back first, however many others stand there', () => {
    const { at, back, isRight } = makePlace();
    writeFileSync(at('rules/one.md'), 'mine\n');
    for (let one = 0; one < 5; one += 1) writeFileSync(at(`rules/${one}`), 'mine\n');
    const told = back({ files: 2, bytes: 100 });
    expect(told.filter(({ isBack }) => isBack)).toHaveLength(3);
    expect(told.filter(({ isBack }) => !isBack)).toEqual([{ description: expect.stringMatching(/^rules: more files/) as string, isBack: false }]);
    expect(isRight()).toBe(true);
    expect(readdirSync(at('rules'))).toHaveLength(4);
  });

  it('are told of once when each of the others is named by itself', () => {
    const { folder, own, at } = makePlace();
    const others = ['1', '2', '3', '4', '5'].map((name) => `rules/${name}`);
    for (const name of others) writeFileSync(at(name), 'mine\n');
    expect(putBack(folder, others, new Map(), own, { files: 2, bytes: 100 }).map(({ description }) => description.split(' ', 3).join(' '))).toEqual([
      expect.stringContaining('rules/1: '), expect.stringContaining('rules/2: '), 'rules/3: more files',
    ]);
  });

  it('are not read to see that they are too large', () => {
    const { at, back } = makePlace();
    // More than node reads into one buffer, and it takes no disk.
    truncateSync(at('settings.json'), 3 * 1024 ** 3);
    expect(back()).toEqual([{ description: expect.stringMatching(/^settings\.json: too much/) as string, isBack: false }]);
    expect(statSync(at('settings.json')).size).toBe(3 * 1024 ** 3);
  });

  it('take the place of a pipe, and no copy is told of', () => {
    const { own, at, back, isRight } = makePlace();
    rmSync(at('settings.json'));
    for (const name of ['settings.json', 'rules/pipe']) spawnSync('mkfifo', [at(name)]);
    expect(back()).toEqual(['rules/pipe', 'settings.json'].map((name) => ({ description: `${name}: what was there holds no text to keep`, isBack: true })));
    expect(isRight()).toBe(true);
    expect(readdirSync(own)).toEqual([]);
    expect(readdirSync(at('rules'))).toEqual(['one.md']);
  });

  // Only Linux lets a name or a link hold any bytes.
  it.runIf(process.platform === 'linux')('are told of beside a name that is not UTF-8, and a link to one is kept as it is', () => {
    const { at, back, isRight } = makePlace();
    const target = Buffer.alloc(2000, 0xff);
    writeFileSync(Buffer.concat([Buffer.from(at('rules/')), Buffer.from([0xff])]), 'mine\n');
    symlinkSync(target, at('rules/link'));
    const told = back();
    expect(told).toHaveLength(2);
    expect(told).toContainEqual({ description: expect.stringContaining('its name is not UTF-8') as string, isBack: false });
    const kept = told.find(({ isBack }) => isBack)?.description.replace('rules/link: ', '') ?? '';
    expect(readlinkSync(kept, { encoding: 'buffer' }).equals(target)).toBe(true);
    expect(isRight()).toBe(true);
  });

  it.runIf(process.platform === 'linux')('are told of when one is named by itself and its name is not UTF-8', () => {
    const { folder, own, at } = makePlace();
    writeFileSync(Buffer.concat([Buffer.from(at('rules/')), Buffer.from([0xff])]), 'unseen\n');
    const unread = { description: expect.stringContaining('its name is not UTF-8') as string, isBack: false };
    expect(putBack(folder, ['rules/\uFFFD'], new Map(), own)).toEqual([unread]);
    // No line for each, however many there are.
    expect(putBack(folder, ['rules/\uFFFD', 'rules/\uFFFD1', 'rules/\uFFFD2'], new Map(), own, { files: 1, bytes: 100 })).toEqual([unread]);
  });

  it('delete no file that was left in their place', () => {
    const { at, back } = makePlace();
    rmSync(at('settings.json'));
    write(at('settings.json/large'), 'mine\n'.repeat(100));
    expect(back({ files: 10, bytes: 100 })).toEqual([
      { description: expect.stringMatching(/^settings\.json\/large: too much/) as string, isBack: false },
      { description: 'settings.json: a folder was there: settings.json/large was left and stands in its place', isBack: false },
    ]);
    expect(statSync(at('settings.json/large')).size).toBe(500);
  });
});

// An agent can write a tree by hand, with names that git itself never would.
it.each(['..', '.git', '.GIT', '.', 'a\uFFFD'])('refuses a commit with a file under a folder named %s, and writes nothing beside the closed files', async (part) => {
  const [folder, own] = [temporaryFolder('closed-'), temporaryFolder('own-')];
  const run = (input: string | Buffer, ...words: string[]): string =>
    execFileSync('git', words, { cwd: folder, input, encoding: 'utf8' }).trim();
  run('', 'init', '--quiet');
  run('', 'commit', '--quiet', '--allow-empty', '-m', 'first');
  const tree = (mode: string, name: string, hash: string): string =>
    run(Buffer.concat([Buffer.from(`${mode} ${name}\0`), Buffer.from(hash, 'hex')]), 'hash-object', '-t', 'tree', '--literally', '-w', '--stdin');
  let hash = tree('100644', 'escaped', run('mine\n', 'hash-object', '-w', '--stdin'));
  // Out of the closed folder, the side of the question and the question's own folder.
  for (let one = 0; one < 3; one += 1) hash = tree('40000', part, hash);
  const commit = run('', 'commit-tree', '-m', 'escape', '-p', 'HEAD', tree('40000', 'closed', hash));
  const plan = await planOf({ folder, closed: ['closed'], environment: {} }, { verb: 'reset', commit });
  if (!('refused' in plan)) await shownChanges(plan, own, {}).catch(() => undefined);
  expect(readdirSync(own)).toEqual([]);
  expect(plan).toEqual({ refused: expect.stringContaining('is no name of a file') as string });
});

// Null for a file that is taken away.
function committed(folder: string, files: Record<string, string | null>): string {
  for (const [name, text] of Object.entries(files)) {
    if (text === null) rmSync(path.join(folder, name));
    else write(path.join(folder, name), text);
  }
  git(folder, 'add', '-A');
  git(folder, 'commit', '--quiet', '-m', 'commit');
  return git(folder, 'rev-parse', 'HEAD').trim();
}
// Two branches from the same commit, with the first one's files on the disk.
function twoSides(base: Record<string, string>, ours: Record<string, string | null>, theirs: Record<string, string | null>) {
  const folder = temporaryFolder('closed-');
  git(folder, 'init', '--quiet');
  const first = committed(folder, base);
  const commit = committed(folder, theirs);
  git(folder, 'checkout', '--quiet', '-b', 'ours', first);
  committed(folder, ours);
  return { folder, plan: () => planOf({ folder, closed: ['closed'], environment: {} }, { verb: 'merge', commit, message: 'merge', fastForward: null }) };
}
const LONG = Array.from({ length: 20 }, (_, line) => `line ${line}\n`).join('');

it('refuses a file on one side where the other has a folder', async () => {
  const { plan } = twoSides({ code: 'code\n' }, { 'closed/x': 'file\n' }, { 'closed/x/y': 'below\n' });
  expect(await plan()).toEqual({ refused: expect.stringContaining('closed/x/y was changed on both sides') as string });
});

it.each([
  ['into the closed files', 'style', 'closed/style', true],
  ['out of them', 'closed/style', 'style', true],
  ['elsewhere', 'style', 'other', false],
])('looks for a file that a side moves %s', async (_name, from, to, isMoving) => {
  const { plan } = twoSides({ [from]: LONG, 'closed/rule': 'old\n' }, { [from]: null, [to]: LONG }, { 'closed/rule': 'new\n' });
  expect(await plan()).toMatchObject({ isMoving, changes: [{ name: 'closed/rule' }] });
});

posixModesSuite('a file beside the changed ones', () => {
  it('is held to what it holds, and refuses the update when it cannot be read', async () => {
    const { folder, plan } = twoSides({ 'closed/rule': 'old\n', 'closed/beside': 'beside\n' }, { code: 'code\n' }, { 'closed/rule': 'new\n' });
    writeFileSync(path.join(folder, 'closed/beside'), 'edited\n');
    const edited = { mode: '100644', text: Buffer.from('edited\n') };
    expect(await plan()).toMatchObject({ changes: [{ name: 'closed/rule' }], passing: [{ name: 'closed/beside', before: edited, after: edited }] });
    chmodSync(path.join(folder, 'closed/beside'), 0);
    expect(await plan()).toEqual({ refused: 'closed/beside cannot be read' });
  });
});
