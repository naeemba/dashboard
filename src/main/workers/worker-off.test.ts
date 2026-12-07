import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { syncedSkills, workerOff } from './worker-off';
import { temporaryFolder } from '../testing/temporary-folder';

function write(file: string, value: unknown): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
}

// A Claude config folder with one language-server plugin installed and two accounts' synced skills.
function claudeHome(): string {
  const folder = temporaryFolder('dashboard-claude-');
  const plugin = path.join(folder, 'plugins', 'cache', 'lsp');
  write(path.join(plugin, '.lsp.json'), {});
  write(path.join(folder, 'plugins', 'installed_plugins.json'), { plugins: { 'lsp@official': [{ installPath: plugin }] } });
  write(path.join(folder, 'skills', 'synced', 'org_one', 'manifest.json'), { skills: [{ name: 'pdf' }, { name: 'docx' }, { name: 'chrome-browser' }] });
  write(path.join(folder, 'skills', 'synced', 'org_two', 'manifest.json'), { skills: [{ name: 'xlsx' }, { skillId: 'nameless' }, 'odd'] });
  return folder;
}

describe('syncedSkills', () => {
  it('names each skill in every account\'s manifest, but the one for Claude in Chrome, which stays on', () => {
    expect(syncedSkills(claudeHome()).sort()).toEqual(['docx', 'pdf', 'xlsx']);
  });

  it('names none from a folder with no synced skills, or a damaged manifest', () => {
    expect(syncedSkills(temporaryFolder('dashboard-claude-'))).toEqual([]);
    const damaged = temporaryFolder('dashboard-claude-');
    write(path.join(damaged, 'skills', 'synced', 'org', 'manifest.json'), '{ not json');
    expect(syncedSkills(damaged)).toEqual([]);
  });
});

describe('workerOff', () => {
  it('turns off the language servers, the unused plugins, the synced skills and the connectors', () => {
    expect(workerOff({ languageServers: false, extras: false, everyModel: null }, claudeHome())).toEqual({
      enabledPlugins: { 'lsp@official': false, 'product-tracking-skills@synced': false, 'playwright@claude-plugins-official': false },
      skillOverrides: { 'anthropic-skills:pdf': 'off', 'anthropic-skills:docx': 'off', 'anthropic-skills:xlsx': 'off' },
      disableClaudeAiConnectors: true,
    });
  });

  it('keeps what the settings keep for workers', () => {
    const folder = claudeHome();
    expect(workerOff({ languageServers: true, extras: true, everyModel: null }, folder)).toEqual({});
    expect(workerOff({ languageServers: true, extras: false, everyModel: null }, folder).enabledPlugins)
      .toEqual({ 'product-tracking-skills@synced': false, 'playwright@claude-plugins-official': false });
    expect(workerOff({ languageServers: false, extras: true, everyModel: null }, folder)).toEqual({ enabledPlugins: { 'lsp@official': false } });
  });

  it('holds every subagent to workers.everyModel, past an Agent call\'s model and an agent\'s own', () => {
    expect(workerOff({ languageServers: true, extras: true, everyModel: 'fable' }, claudeHome()))
      .toEqual({ env: { CLAUDE_CODE_SUBAGENT_MODEL: 'fable', CLAUDE_CODE_SUBAGENT_MODEL_FORCE: '1' } });
  });

  it('turns no skill off when none can be read, and the rest still', () => {
    const off = workerOff({ languageServers: false, extras: false, everyModel: null }, temporaryFolder('dashboard-claude-'));
    expect(off).not.toHaveProperty('skillOverrides');
    expect(off.disableClaudeAiConnectors).toBe(true);
  });
});
