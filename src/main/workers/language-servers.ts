import { existsSync } from 'node:fs';
import path from 'node:path';
import { isRecord } from '../../shared/app/is-record';
import { readText } from '../app/missing-file';

// Claude Code's language servers come from plugins (typescript-lsp and its kind), and each session
// starts its own over stdio: a new-crm worker's tsserver held 1.4-1.7G, the largest share of a
// light pane, and nothing lets sessions share one. A worker is started with every plugin that does
// nothing but serve a language turned off, in the settings it runs under (appSessionSettings); main
// and a claude started by hand keep them. workers.languageServers in the settings file keeps them for
// workers too. ENABLE_LSP_TOOL=0 is no switch for this: the servers still start (docs/workers).

// What a plugin's manifest may declare besides lspServers, each of which a disabled plugin would take
// away with its server.
const OTHER_PARTS = ['commands', 'agents', 'skills', 'hooks', 'mcpServers', 'outputStyles', 'monitors', 'themes', 'workflows', 'channels'];
// What a plugin's folder brings without its manifest naming it.
const DEFAULT_PARTS = ['commands', 'agents', 'skills', 'hooks', '.mcp.json', 'output-styles', 'monitors'];

// A plugin whose whole job is a language server: its manifest declares lspServers (or its folder has
// a .lsp.json) and nothing else a session would lose with it. One that also brings a skill or a hook
// stays on, server and all.
export function servesOnlyLanguages(manifest: Record<string, unknown>, folderHas: (name: string) => boolean): boolean {
  const servers = manifest.lspServers !== undefined || folderHas('.lsp.json');
  return servers && !OTHER_PARTS.some((part) => manifest[part] !== undefined) && !DEFAULT_PARTS.some(folderHas);
}

function readJson(file: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(readText(file) ?? '{}');
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

// Where Claude Code keeps its plugins: CLAUDE_CONFIG_DIR, or .claude in the home folder.
export function claudeFolder(environment: Readonly<Record<string, string | undefined>>, home: string): string {
  return environment.CLAUDE_CONFIG_DIR || path.join(home, '.claude');
}

// The installed plugins that serve only a language, as `name@marketplace`, the key enabledPlugins
// takes. A plugin's manifest is its marketplace entry under its own .claude-plugin/plugin.json, since
// a marketplace may declare the servers itself (claude-plugins-official does, with no plugin.json).
// Anything unreadable is no plugin: a worker then starts as it would without this.
export function languageServerPlugins(folder: string): string[] {
  const installed = readJson(path.join(folder, 'plugins', 'installed_plugins.json')).plugins;
  const marketplaces = readJson(path.join(folder, 'plugins', 'known_marketplaces.json'));
  if (!isRecord(installed)) return [];
  const entryOf = (name: string, marketplace: string): Record<string, unknown> => {
    const known = marketplaces[marketplace];
    if (!isRecord(known) || typeof known.installLocation !== 'string') return {};
    const listed = readJson(path.join(known.installLocation, '.claude-plugin', 'marketplace.json')).plugins;
    const entry = Array.isArray(listed) ? listed.find((plugin: unknown) => isRecord(plugin) && plugin.name === name) : undefined;
    return isRecord(entry) ? entry : {};
  };
  return Object.entries(installed).filter(([id, installs]) => {
    const [name, marketplace = ''] = id.split('@');
    const install: unknown = Array.isArray(installs) ? installs[0] : undefined;
    if (!isRecord(install) || typeof install.installPath !== 'string') return false;
    const folderOf = install.installPath;
    const manifest = { ...entryOf(name, marketplace), ...readJson(path.join(folderOf, '.claude-plugin', 'plugin.json')) };
    return servesOnlyLanguages(manifest, (part) => existsSync(path.join(folderOf, part)));
  }).map(([id]) => id);
}

// The plugins a worker starts with off: none when the settings keep language servers for workers.
export function languageServersOff(keep: boolean, folder: string): string[] {
  return keep ? [] : languageServerPlugins(folder);
}

// The enabledPlugins a worker's settings carry: each of `plugins` off.
export function pluginsTurnedOff(plugins: readonly string[]): Record<string, false> {
  return Object.fromEntries(plugins.map((id) => [id, false]));
}
