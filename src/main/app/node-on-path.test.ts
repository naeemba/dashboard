import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isExecutableFile, nodeOnPath, warningWithoutNode, NODE_MISSING, NODE_MISSING_ON_WINDOWS } from './node-on-path';
import type { ShellPath } from './shell-path';
import { temporaryFolder } from '../testing/temporary-folder';
import { posixModesSuite } from '../testing/windows-skips';

describe('nodeOnPath', () => {
  const found = (file: string) => file === '/opt/fnm/bin/node';
  it('finds node in any entry of the PATH', () => {
    expect(nodeOnPath('/usr/bin:/opt/fnm/bin', 'darwin', found)).toBe(true);
  });
  it('is false when no entry holds it', () => expect(nodeOnPath('/usr/bin:/bin', 'darwin', found)).toBe(false));
  it('is false on an empty PATH, never asking about a file at the root', () => {
    const asked: string[] = [];
    expect(nodeOnPath('', 'linux', (file) => { asked.push(file); return true; })).toBe(false);
    expect(asked).toEqual([]);
  });
  it('reads a Windows PATH by its own separator and program name', () => {
    const windows = (file: string) => file === path.win32.join('C:\\node', 'node.exe');
    expect(nodeOnPath('C:\\Windows;C:\\node', 'win32', windows)).toBe(true);
  });
});

posixModesSuite('isExecutableFile', () => {
  it('is true for an executable file only, not a plain file or a folder', () => {
    const folder = temporaryFolder('node-on-path');
    const program = path.join(folder, 'node');
    writeFileSync(program, '');
    expect(isExecutableFile(program)).toBe(false);
    chmodSync(program, 0o755);
    expect(isExecutableFile(program)).toBe(true);
    mkdirSync(path.join(folder, 'dir'), { mode: 0o755 });
    expect(isExecutableFile(path.join(folder, 'dir'))).toBe(false);
    expect(isExecutableFile(path.join(folder, 'gone'))).toBe(false);
  });
});

describe('warningWithoutNode', () => {
  const read = (answers: ShellPath[]) => () => Promise.resolve(answers.shift() as ShellPath);
  const noNode = () => false;

  it('warns once per run when the login shell answered a PATH without node', async () => {
    const warned: string[] = [];
    const answers = [{ ok: true, path: '/usr/bin' }, { ok: true, path: '/usr/bin' }];
    const wrapped = warningWithoutNode(read(answers), 'darwin', noNode, (message) => warned.push(message));
    expect(await wrapped()).toEqual({ ok: true, path: '/usr/bin' });
    await wrapped();
    expect(warned).toEqual([NODE_MISSING]);
  });
  it('says nothing about node while the shell has not answered: the fallback already warns', async () => {
    const warned: string[] = [];
    const answers = [{ ok: false, path: '/usr/bin', failure: 'timed out' }, { ok: true, path: '/usr/bin' }];
    const wrapped = warningWithoutNode(read(answers), 'darwin', noNode, (message) => warned.push(message));
    await wrapped();
    expect(warned).toEqual([]);
    await wrapped();
    expect(warned).toEqual([NODE_MISSING]);
  });
  it('says nothing when node is on the PATH, and asks only once', async () => {
    const warned: string[] = [];
    let asked = 0;
    const answers = [{ ok: true, path: '/opt/fnm/bin' }, { ok: true, path: '/opt/fnm/bin' }];
    const wrapped = warningWithoutNode(read(answers), 'darwin', () => { asked += 1; return true; }, (message) => warned.push(message));
    await wrapped();
    await wrapped();
    expect(warned).toEqual([]);
    expect(asked).toBe(1);
  });
  it('points a Windows user at no login shell startup file', async () => {
    const warned: string[] = [];
    const wrapped = warningWithoutNode(read([{ ok: true, path: 'C:\\Windows' }]), 'win32', noNode, (message) => warned.push(message));
    await wrapped();
    expect(warned).toEqual([NODE_MISSING_ON_WINDOWS]);
    expect(warned[0]).not.toContain('~/.zshenv');
  });
  it('names what needs node and where to put it', () => {
    expect(NODE_MISSING).toContain('login shell\'s PATH');
    expect(NODE_MISSING).toContain('dashboard MCP server');
    expect(NODE_MISSING).toContain('~/.zshenv');
  });
});
