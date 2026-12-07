import { readdirSync } from 'node:fs';
import path from 'node:path';
import { isRecord } from '../../shared/app/is-record';
import { readRecord } from '../app/string-record-file';
import type { Settings } from '../../shared/settings/settings';
import { languageServerPlugins } from './language-servers';

// What a worker's settings turn off, merged into them by appSessionSettings; main and a claude started
// by hand keep all of it. Besides the language servers (language-servers.ts), the extras no worker used
// in the week measured (2026-12-07): the claude.ai connectors (4.4k tokens of a worker's prefix), the
// skills synced from claude.ai (3.2k), and two plugins (1.9k). workers.extras in the settings file keeps
// the extras for workers. Not here: Claude in Chrome, which screens turn on (chat-chrome.ts), and the
// plugins that change how a worker writes code, which are the person's to turn off (docs/workers).
// With workers.everyModel set, it also holds every subagent to that model: read
// at each start, so the next start takes a change, and in the settings, which a screen and a terminal
// worker both carry, where the pane's environment is the shell's from before the change.
export type WorkerOff = {
  enabledPlugins?: Record<string, false>;
  skillOverrides?: Record<string, 'off'>;
  disableClaudeAiConnectors?: true;
  env?: Record<string, string>;
};

type WorkerKeeps = Pick<Settings['workers'], 'languageServers' | 'extras' | 'everyModel'>;

// Plugins rather than synced skills, so enabledPlugins turns them off by name.
const UNUSED_PLUGINS = ['product-tracking-skills@synced', 'playwright@claude-plugins-official'];

// Synced skills that go with a tool a worker keeps: Claude in Chrome's guidance stays while Chrome does.
const SYNCED_SKILLS_KEPT = new Set(['chrome-browser']);

// The skills synced from claude.ai a worker starts without, read at each start from each account's
// manifest under skills/synced (a list written here would miss the next one synced). Anything
// unreadable is no skill.
export function syncedSkills(folder: string): string[] {
  const synced = path.join(folder, 'skills', 'synced');
  let accounts: string[];
  try {
    accounts = readdirSync(synced);
  } catch {
    return [];
  }
  return accounts.flatMap((account) => {
    const skills = readRecord(path.join(synced, account, 'manifest.json')).skills;
    return Array.isArray(skills) ? skills.flatMap((skill) => (isRecord(skill) && typeof skill.name === 'string' && !SYNCED_SKILLS_KEPT.has(skill.name) ? [skill.name] : [])) : [];
  });
}

// `folder` is Claude Code's own (claudeFolder).
export function workerOff(keeps: WorkerKeeps, folder: string): WorkerOff {
  const plugins = [...(keeps.languageServers ? [] : languageServerPlugins(folder)), ...(keeps.extras ? [] : UNUSED_PLUGINS)];
  const skills = keeps.extras ? [] : syncedSkills(folder);
  return {
    // Without FORCE, an Agent call's model and an agent's own frontmatter win over the model.
    ...(keeps.everyModel !== null && { env: { CLAUDE_CODE_SUBAGENT_MODEL: keeps.everyModel, CLAUDE_CODE_SUBAGENT_MODEL_FORCE: '1' } }),
    ...(plugins.length > 0 && { enabledPlugins: Object.fromEntries(plugins.map((id) => [id, false as const])) }),
    ...(skills.length > 0 && { skillOverrides: Object.fromEntries(skills.map((name) => [`anthropic-skills:${name}`, 'off' as const])) }),
    ...(!keeps.extras && { disableClaudeAiConnectors: true as const }),
  };
}
