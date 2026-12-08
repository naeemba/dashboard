import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { addedLines, buildChangeNote, commandSurface, onceAProject } from './command-surface';
import { DASHBOARD_TOOLS, type DashboardTool } from './mcp-tools';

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
  // A main once told the person for an hour it had no way to set the workers' model, on a build that had one.
  it('says nothing on the first launch or the same build again, and once for what a new build added', () => {
    const userData = temporaryFolder('command-surface-');
    expect(buildChangeNote(userData, '1.0.0', [budget])).toBeNull();
    expect(buildChangeNote(userData, '1.0.0', [budget])).toBeNull();
    expect(buildChangeNote(userData, '1.1.0', [budget, workers])).toBe(
      'The app is on build 1.1.0 now, which added these commands and options (each is also a dashboard MCP tool):\n'
        + '  - workers (workers): the workers',
    );
    expect(buildChangeNote(userData, '1.1.0', [budget, workers])).toBeNull();
    // An older build installed over it adds nothing.
    expect(buildChangeNote(userData, '1.0.0', [budget])).toBeNull();
  });

  it('reads a record that does not parse as none, and writes every tool of this build', () => {
    const userData = temporaryFolder('command-surface-');
    writeFileSync(join(userData, 'command-surface.json'), '{"workers": "model"}');
    expect(buildChangeNote(userData, '1.1.0', DASHBOARD_TOOLS)).toBeNull();
    expect(JSON.parse(readFileSync(join(userData, 'command-surface.json'), 'utf8'))).toEqual(commandSurface(DASHBOARD_TOOLS));
  });
});

describe('onceAProject', () => {
  it('tells each project\'s main once however often its page opens, and nobody with no note', () => {
    const told: string[] = [];
    const tell = onceAProject('added workers', (slot, note) => told.push(`${slot} ${note}`));
    tell(0, '/work/api');
    tell(2, '/work/api');
    tell(1, '/work/web');
    expect(told).toEqual(['0 added workers', '1 added workers']);
    const silent = onceAProject(null, (slot, note) => told.push(`${slot} ${note}`));
    silent(0, '/work/api');
    expect(told).toHaveLength(2);
  });
});
