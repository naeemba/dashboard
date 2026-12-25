import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Pins the process boundaries in eslint.config.mjs (app-rule-2). A rule that stops matching and a
// clean tree look the same to `pnpm exec eslint .`, so each case here is one crossing that must fail.
const eslint = new ESLint();
// Loads eslint.config.mjs and its plugins while the file is collected, which no test timeout counts:
// left to the first lintText, that one test paid 0.4 s of loading alone and over 5 s under load.
await eslint.calculateConfigForFile('src/main/probe.ts');

const boundaryErrors = async (filePath: string, source: string): Promise<string[]> => {
  const [result] = await eslint.lintText(source, { filePath });
  return result.messages
    .filter((message) => message.ruleId === '@typescript-eslint/no-restricted-imports' || message.ruleId === 'no-restricted-syntax')
    .map((message) => message.ruleId ?? '');
};

describe('process boundaries', () => {
  it.each([
    ['src/renderer/probe.ts', "import { x } from '../main/app/projects';"],
    ['src/renderer/probe.ts', "import type { Project } from '../../main/app/projects';"],
    ['src/renderer/probe.ts', "import '../../preload/preload';"],
    ['src/renderer/probe.ts', "import { query } from '@anthropic-ai/claude-agent-sdk';"],
    ['src/renderer/probe.ts', "import fs from 'fs';"],
    ['src/renderer/probe.ts', "import { readFile } from 'fs/promises';"],
    ['src/renderer/probe.ts', "import started from 'electron-squirrel-startup';"],
    ['src/renderer/probe.ts', "export const os = await import('node:os');"],
    ['src/renderer/probe.ts', "export type Copy = import('../../main/app/projects').Project;"],
    ['src/main/probe.ts', "import { x } from '../renderer/page';"],
    ['src/main/probe.ts', "import '../../preload/preload';"],
    ['src/main/probe.ts', "import { marked } from 'marked';"],
    ['src/main/probe.ts', "export const page = await import('../renderer/page');"],
    ['src/shared/probe.ts', "import { x } from '../../main/app/projects';"],
    ['src/shared/probe.ts', "import '../../preload/preload';"],
    ['src/shared/probe.ts', "import { ipcRenderer } from 'electron';"],
    ['src/preload/probe.ts', "import '../renderer/renderer';"],
    ['src/preload/probe.ts', "import '../main/main';"],
    ['src/preload/probe.ts', "import { marked } from 'marked';"],
    ['src/preload/probe.ts', "import fs from 'node:fs';"],
    ['src/preload/probe.ts', "import path from 'path';"],
  ])('%s fails on %s', async (filePath, source) => {
    expect(await boundaryErrors(filePath, source)).toHaveLength(1);
  });

  it.each([
    ['src/renderer/probe.ts', "import type { Query } from '@anthropic-ai/claude-agent-sdk';"],
    ['src/renderer/probe.ts', "export type Stats = import('node:fs').Stats;"],
    ['src/renderer/probe.ts', "import { x } from '../shared/util/x';"],
    ['src/main/probe.ts', "import fs from 'node:fs';"],
    ['src/preload/probe.ts', "import { ipcRenderer } from 'electron';"],
    ['src/preload/probe.ts', "import type { DashboardBridge } from '../shared/app/bridge';"],
  ])('%s allows %s', async (filePath, source) => {
    expect(await boundaryErrors(filePath, source)).toEqual([]);
  });
});

// Pins app-rule-3: core never reaches Electron, and main.ts and src/main/electron/ may.
describe("core's line in main", () => {
  it.each([
    ['src/main/probe.ts', "import { app } from 'electron';"],
    ['src/main/core.ts', "import { app } from 'electron';"],
    ['src/main/board/probe.ts', "import type { BrowserWindow } from 'electron';"],
    ['src/main/board/probe.ts', "import { net } from 'electron/main';"],
    ['src/main/board/probe.ts', "import started from 'electron-squirrel-startup';"],
    ['src/main/board/probe.ts', "import { openAppWindow } from '../electron/app-window';"],
    ['src/main/core.ts', "import type { x } from './electron/app-window';"],
    ['src/main/board/probe.ts', "export const electron = await import('electron');"],
    ['src/main/board/probe.ts', "export const page = await import('../electron/app-window');"],
    ['src/main/board/probe.ts', "export type Window = import('electron').BrowserWindow;"],
    ['src/main/board/probe.ts', 'export type Contents = Electron.WebContents;'],
    ['src/main/board/probe.ts', 'export class Probe implements Electron.WebContents {}'],
    ['src/main/board/probe.test.ts', "import { app } from 'electron';"],
    ['src/main/command/failure-line.ts', "import { app } from 'electron';"],
  ])('%s fails on %s', async (filePath, source) => {
    expect(await boundaryErrors(filePath, source)).toHaveLength(1);
  });

  it.each([
    ['src/main/main.ts', "import { app } from 'electron';"],
    ['src/main/electron/probe.ts', "import { app, type BrowserWindow } from 'electron';"],
    ['src/main/electron/probe.test.ts', "export const electron = await import('electron');"],
  ])('%s allows %s', async (filePath, source) => {
    expect(await boundaryErrors(filePath, source)).toEqual([]);
  });

  it('keeps the process boundaries in src/main/electron/', async () => {
    expect(await boundaryErrors('src/main/electron/probe.ts', "import { x } from '../../renderer/page';")).toHaveLength(1);
  });
});

// Pins workflow-rule-4: a test makes its folder through temporaryFolder(), never mkdtemp itself.
describe('test folders', () => {
  const folderErrors = async (filePath: string, source: string): Promise<string[]> => {
    const [result] = await eslint.lintText(source, { filePath });
    return result.messages.map((message) => message.ruleId ?? '').filter((ruleId) => ruleId !== '@typescript-eslint/no-unused-vars');
  };

  it.each([
    ['src/main/probe.test.ts', "import { mkdtempSync } from 'node:fs';"],
    ['src/main/probe.test.ts', "import { mkdtemp } from 'node:fs/promises';"],
    ['src/main/board/probe-fixture.ts', "import { mkdtempSync } from 'fs';"],
  ])('%s fails on %s', async (filePath, source) => {
    expect(await folderErrors(filePath, source)).toEqual(['no-restricted-imports']);
  });

  it('keeps the process boundaries in a test file', async () => {
    expect(await folderErrors('src/main/probe.test.ts', "import { x } from '../renderer/page';")).toEqual(['@typescript-eslint/no-restricted-imports']);
  });

  it('leaves the helper itself alone', async () => {
    expect(await folderErrors('src/main/testing/temporary-folder.ts', "import { mkdtempSync } from 'node:fs';")).toEqual([]);
  });
});

// Pins conventions-rule-4: 600 code lines a file, and comments and blank lines are free.
describe('file size', () => {
  const sizeErrors = async (source: string): Promise<string[]> => {
    const [result] = await eslint.lintText(source, { filePath: 'src/main/probe.ts' });
    return result.messages.filter((message) => message.ruleId === 'max-lines').map((message) => message.ruleId ?? '');
  };
  const code = (lines: number): string => Array.from({ length: lines }, (_, index) => `export const line${index} = ${index};`).join('\n');

  it('fails a file of 601 code lines', async () => {
    expect(await sizeErrors(code(601))).toEqual(['max-lines']);
  });

  it('allows 600 code lines under any amount of explanation', async () => {
    expect(await sizeErrors(`${'// why\n\n'.repeat(300)}/*\n${'reason\n'.repeat(100)}*/\n${code(600)}`)).toEqual([]);
  });
});

// Pins errors-rule-1: an error shown to a person goes through failureText, never String(error).
// The probes import nothing, so the one `no-restricted-syntax` they can raise is this one.
describe('String(error)', () => {
  const source = 'export const say = (error: unknown): string => `failed: ${String(error)}`;';

  it.each(['src/renderer/probe.ts', 'src/main/probe.ts', 'src/shared/probe.ts', 'src/preload/probe.ts'])('fails in %s', async (filePath) => {
    expect(await boundaryErrors(filePath, source)).toHaveLength(1);
  });

  it.each([
    'export const say = (thrown: unknown): string => String(thrown);',
    'export const say = (error: unknown): string => `failed: ${error}`;',
  ])('fails on %s', async (other) => {
    expect(await boundaryErrors('src/renderer/probe.ts', other)).toHaveLength(1);
  });

  it.each(['src/shared/errors/failure.ts', 'src/main/command/failure-line.ts'])('allows it in %s', async (filePath) => {
    expect(await boundaryErrors(filePath, source)).toEqual([]);
  });

  it.each([
    ['src/shared/errors/failure.ts', "import { x } from '../../main/app/projects';"],
    ['src/main/command/failure-line.ts', "import { x } from '../../renderer/page';"],
    ['src/shared/errors/failure.ts', "export const projects = await import('../../main/app/projects');"],
    ['src/main/command/failure-line.ts', "export const page = await import('../../renderer/page');"],
  ])('keeps the process boundaries in %s', async (filePath, imports) => {
    expect(await boundaryErrors(filePath, imports)).toHaveLength(1);
  });

  it('leaves String on anything else alone', async () => {
    expect(await boundaryErrors('src/renderer/probe.ts', 'export const text = (count: number): string => String(count);')).toEqual([]);
  });
});

// Pins workflow-decision-15: a test waits with until(), never a fixed sleep.
describe('sleeps in tests', () => {
  const sleep = 'export const wait = async (): Promise<void> => { await new Promise((resolve) => setTimeout(resolve, 50)); };';

  it.each(['src/renderer/probe.test.ts', 'src/main/probe.test.ts', 'src/shared/probe.test.ts', 'src/preload/probe.test.ts', 'probe.test.ts'])('fails in %s', async (filePath) => {
    expect(await boundaryErrors(filePath, sleep)).toHaveLength(1);
  });

  it('fails a sleep with no delay, one inside a block, and one through an arrow', async () => {
    expect(await boundaryErrors('src/main/probe.test.ts', 'export const turn = () => new Promise((done) => { setTimeout(done); });')).toHaveLength(1);
    expect(await boundaryErrors('src/main/probe.test.ts', 'export const turn = () => new Promise<void>((resolve) => setTimeout(() => resolve(), 50));')).toHaveLength(1);
  });

  it('fails node\'s promised setTimeout, and a sleep in a fixture', async () => {
    const [result] = await eslint.lintText("import { setTimeout as delay } from 'node:timers/promises';", { filePath: 'src/main/probe.test.ts' });
    expect(result.messages.map((message) => message.ruleId)).toContain('no-restricted-imports');
    expect(await boundaryErrors('src/main/board/probe-fixture.ts', sleep)).toHaveLength(1);
    const [script] = await eslint.lintText("import { setTimeout } from 'node:timers/promises';", { filePath: 'scripts/probe.test.mjs' });
    expect(script.messages.map((message) => message.ruleId)).toContain('no-restricted-imports');
  });

  it('leaves a timer that is not a wait alone, and a sleep outside a test', async () => {
    expect(await boundaryErrors('src/main/probe.test.ts', 'export const slow = () => new Promise((resolve) => setTimeout(() => resolve(1), 150));')).toEqual([]);
    expect(await boundaryErrors('src/main/probe.test.ts', 'export const cut = (socket: { destroy(): void }) => new Promise(() => setTimeout(() => socket.destroy(), 20));')).toEqual([]);
    expect(await boundaryErrors('src/main/probe.ts', sleep)).toEqual([]);
  });

  it('keeps the process boundaries and the String(error) rule in a test file', async () => {
    expect(await boundaryErrors('src/main/probe.test.ts', "export const page = await import('../renderer/page');")).toHaveLength(1);
    expect(await boundaryErrors('src/renderer/probe.test.ts', 'export const say = (error: unknown): string => String(error);')).toHaveLength(1);
  });
});

// Pins workflow-rule-6: a main test skips Windows through windows-skips.ts, never a bare call.
describe('bare Windows skips', () => {
  it.each([
    "it.skipIf(process.platform === 'win32')('x', () => {});",
    "it.runIf(process.platform !== 'win32')('x', () => {});",
    "it.runIf(process.platform != 'win32')('x', () => {});",
    "describe.skipIf(process.platform === 'win32')('x', () => {});",
  ])('fails %s in a main test', async (source) => {
    expect(await boundaryErrors('src/main/probe.test.ts', source)).toHaveLength(1);
  });

  it('leaves the Windows twins, another platform, and windows-skips.ts alone', async () => {
    expect(await boundaryErrors('src/main/probe.test.ts', "it.runIf(process.platform === 'win32')('x', () => {});")).toEqual([]);
    expect(await boundaryErrors('src/main/probe.test.ts', "it.skipIf(process.platform !== 'win32')('x', () => {});")).toEqual([]);
    expect(await boundaryErrors('src/main/probe.test.ts', "describe.skipIf(process.platform !== 'linux')('x', () => {});")).toEqual([]);
    expect(await boundaryErrors('src/main/testing/windows-skips.ts', "export const posixModesOnly = it.skipIf(process.platform === 'win32');")).toEqual([]);
  });
});
