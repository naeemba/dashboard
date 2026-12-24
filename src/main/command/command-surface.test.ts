import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { off } from '../../shared/testing/features-off';
import { temporaryFolder } from '../testing/temporary-folder';
import { addedLines, buildChangeNote, commandSurface } from './command-surface';
import { DASHBOARD_TOOLS, type DashboardTool } from './mcp-tools';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

const flag = (name: string) => ({ name, type: 'string' as const, description: `the ${name}`, flag: true, required: false });
const workers: DashboardTool = { name: 'workers', words: ['workers'], description: 'the workers', parameters: [flag('model'), flag('every-model')], allowed: false };
const budget: DashboardTool = { name: 'budget', words: ['budget'], description: 'the usage', parameters: [], allowed: true };

describe('addedLines', () => {
  it('names a new verb with what it does, a new flag of an old one, and nothing it already had', () => {
    expect(addedLines([workers, budget], { workers: ['every-model'] })).toEqual([
      'workers: --model, the model',
      'budget (budget): the usage',
    ]);
    expect(addedLines([workers, budget], commandSurface([workers, budget]))).toEqual([]);
  });
});

describe('buildChangeNote', () => {
  const note = 'The app is on build 1.1.0 now, which added these commands and options (each is also a dashboard MCP tool):\n'
    + '  - workers (workers): the workers';

  // A main once told the person for an hour it had no way to set the workers' model, on a build that had one.
  it('says nothing on a first opening or the same build again, and once for what a new build added', () => {
    const userData = temporaryFolder('command-surface-');
    expect(buildChangeNote(userData, '/work/api', '1.0.0', [budget], true)).toBeNull();
    expect(buildChangeNote(userData, '/work/api', '1.0.0', [budget], true)).toBeNull();
    expect(buildChangeNote(userData, '/work/api', '1.1.0', [budget, workers], true)).toBe(note);
    expect(buildChangeNote(userData, '/work/api', '1.1.0', [budget, workers], true)).toBeNull();
    // An older build installed over it adds nothing.
    expect(buildChangeNote(userData, '/work/api', '1.0.0', [budget], true)).toBeNull();
  });

  // A project closed through a launch on the new build still hears of it when it next opens.
  it('keeps each project\'s record apart, and tells no main starting a new conversation', () => {
    const userData = temporaryFolder('command-surface-');
    buildChangeNote(userData, '/work/api', '1.0.0', [budget], true);
    buildChangeNote(userData, '/work/web', '1.0.0', [budget], true);
    expect(buildChangeNote(userData, '/work/api', '1.1.0', [budget, workers], false)).toBeNull();
    expect(buildChangeNote(userData, '/work/api', '1.1.0', [budget, workers], true)).toBeNull();
    expect(buildChangeNote(userData, '/work/web', '1.1.0', [budget, workers], true)).toBe(note);
  });

  it('tells nothing of a feature that is off, nor of one turned back on under the same build', () => {
    const userData = temporaryFolder('command-surface-');
    buildChangeNote(userData, '/work/api', '1.0.0', [budget], true);
    off.add('workers');
    expect(buildChangeNote(userData, '/work/api', '1.1.0', [budget, workers], true)).toBeNull();
    off.clear();
    expect(buildChangeNote(userData, '/work/api', '1.1.0', [budget, workers], true)).toBeNull();
  });

  it('reads a record that does not parse as none, and writes every tool of this build', () => {
    const userData = temporaryFolder('command-surface-');
    writeFileSync(join(userData, 'command-surface.json'), '{"/work/api": {"workers": "model"}}');
    expect(buildChangeNote(userData, '/work/api', '1.1.0', DASHBOARD_TOOLS, true)).toBeNull();
    expect(JSON.parse(readFileSync(join(userData, 'command-surface.json'), 'utf8'))).toEqual({ '/work/api': commandSurface(DASHBOARD_TOOLS) });
  });
});
