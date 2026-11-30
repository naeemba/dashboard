import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { claudeFolder, languageServerPlugins, languageServersOff, pluginsTurnedOff, servesOnlyLanguages } from './language-servers';
import { temporaryFolder } from '../testing/temporary-folder';

const SERVER = { typescript: { command: 'typescript-language-server', args: ['--stdio'], extensionToLanguage: { '.ts': 'typescript' } } };

function write(file: string, value: unknown): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
}

// A Claude config folder laid out as Claude Code keeps one: installed_plugins.json naming each
// plugin's folder, and a marketplace that declares some servers in its own entries.
function claudeHome(): string {
  const folder = temporaryFolder('dashboard-claude-');
  const marketplace = path.join(folder, 'plugins', 'marketplaces', 'official');
  const installed = (name: string) => path.join(folder, 'plugins', 'cache', name);
  write(path.join(folder, 'plugins', 'known_marketplaces.json'), { official: { installLocation: marketplace } });
  write(path.join(marketplace, '.claude-plugin', 'marketplace.json'), {
    plugins: [
      { name: 'typescript-lsp', lspServers: SERVER },
      { name: 'mixed', lspServers: SERVER, skills: ['./skills'] },
      { name: 'plain' },
    ],
  });
  for (const name of ['typescript-lsp', 'mixed', 'plain', 'own-manifest', 'lsp-file', 'skilled']) write(path.join(installed(name), 'README.md'), name);
  write(path.join(installed('own-manifest'), '.claude-plugin', 'plugin.json'), { name: 'own-manifest', lspServers: SERVER });
  write(path.join(installed('lsp-file'), '.lsp.json'), SERVER);
  write(path.join(installed('skilled'), '.claude-plugin', 'plugin.json'), { name: 'skilled', lspServers: SERVER });
  write(path.join(installed('skilled'), 'skills', 'one', 'SKILL.md'), 'a skill');
  const plugins = Object.fromEntries(['typescript-lsp@official', 'mixed@official', 'plain@official', 'own-manifest@elsewhere', 'lsp-file@elsewhere', 'skilled@elsewhere']
    .map((id) => [id, [{ scope: 'user', installPath: installed(id.split('@')[0]) }]]));
  write(path.join(folder, 'plugins', 'installed_plugins.json'), { version: 2, plugins });
  return folder;
}

describe('servesOnlyLanguages', () => {
  const none = () => false;
  it('is a manifest with lspServers and nothing a session would lose besides', () => {
    expect(servesOnlyLanguages({ name: 'x', description: 'y', lspServers: SERVER }, none)).toBe(true);
    expect(servesOnlyLanguages({ name: 'x' }, (part) => part === '.lsp.json')).toBe(true);
    expect(servesOnlyLanguages({ name: 'x' }, none)).toBe(false);
    for (const part of ['commands', 'agents', 'skills', 'hooks', 'mcpServers', 'outputStyles']) {
      expect(servesOnlyLanguages({ lspServers: SERVER, [part]: './x' }, none)).toBe(false);
    }
    for (const part of ['skills', 'commands', 'hooks', '.mcp.json']) {
      expect(servesOnlyLanguages({ lspServers: SERVER }, (name) => name === part)).toBe(false);
    }
  });
});

describe('languageServerPlugins', () => {
  it('names each installed plugin that serves only a language, from its marketplace entry, manifest or .lsp.json', () => {
    expect(languageServerPlugins(claudeHome()).sort()).toEqual(['lsp-file@elsewhere', 'own-manifest@elsewhere', 'typescript-lsp@official']);
  });

  it('names none from a folder with no plugins, or a damaged list', () => {
    expect(languageServerPlugins(temporaryFolder('dashboard-claude-'))).toEqual([]);
    const damaged = temporaryFolder('dashboard-claude-');
    write(path.join(damaged, 'plugins', 'installed_plugins.json'), '{ not json');
    expect(languageServerPlugins(damaged)).toEqual([]);
  });

  it('skips a plugin with no folder, and reads one from an unknown marketplace by its own folder only', () => {
    const folder = temporaryFolder('dashboard-claude-');
    const own = path.join(folder, 'plugins', 'cache', 'own');
    write(path.join(own, '.lsp.json'), SERVER);
    write(path.join(folder, 'plugins', 'known_marketplaces.json'), { broken: { installLocation: 7 } });
    write(path.join(folder, 'plugins', 'installed_plugins.json'), {
      plugins: { 'own@nowhere': [{ installPath: own }], 'own@broken': [{ installPath: own }], 'gone@nowhere': [], 'odd@nowhere': 'x', 'bare': [{}] },
    });
    expect(languageServerPlugins(folder).sort()).toEqual(['own@broken', 'own@nowhere']);
  });
});

describe('languageServersOff', () => {
  it('turns none off when the settings keep language servers for workers', () => {
    const folder = claudeHome();
    expect(languageServersOff(true, folder)).toEqual([]);
    expect(languageServersOff(false, folder)).toHaveLength(3);
  });
});

describe('claudeFolder', () => {
  it('is CLAUDE_CONFIG_DIR, or .claude in the home folder when it is unset or empty', () => {
    expect(claudeFolder({ CLAUDE_CONFIG_DIR: '/c' }, '/home/ann')).toBe('/c');
    expect(claudeFolder({ CLAUDE_CONFIG_DIR: '' }, '/home/ann')).toBe(path.join('/home/ann', '.claude'));
    expect(claudeFolder({}, '/home/ann')).toBe(path.join('/home/ann', '.claude'));
  });
});

describe('pluginsTurnedOff', () => {
  it('is each plugin set to false, as enabledPlugins takes it', () => {
    expect(pluginsTurnedOff(['a@m', 'b@m'])).toEqual({ 'a@m': false, 'b@m': false });
  });
});
