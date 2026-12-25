import { chmodSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { write } from '../sandbox/sandbox-fixture';
import { temporaryFolder } from '../testing/temporary-folder';
import { everythingAt, putBack } from './closed-files';

const NAMES = ['settings.json', 'rules', 'nested/deep.json'];

function makePlace() {
  const [folder, own] = [temporaryFolder('closed-'), temporaryFolder('own-')];
  for (const name of ['settings.json', 'rules/one.md', 'nested/deep.json']) write(path.join(folder, name), 'agreed\n');
  const files = everythingAt(folder, NAMES);
  return {
    folder, own, at: (name: string) => path.join(folder, name),
    back: () => putBack(folder, NAMES, files, own),
    isRight: () => ['settings.json', 'rules/one.md', 'nested/deep.json'].every((name) => readFileSync(path.join(folder, name), 'utf8') === 'agreed\n'),
  };
}

describe('files put back once the agent is gone', () => {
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
    expect(back()).toEqual([{ description: expect.stringMatching(/^settings\.json: /) as string, isBack: false }]);
    expect(readFileSync(at('settings.json/mine'), 'utf8')).toBe('mine\n');
  });
});
