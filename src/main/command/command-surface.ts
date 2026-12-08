import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isRecord } from '../../shared/app/is-record';
import { replaceFile } from '../app/replace-file';
import type { DashboardTool } from './mcp-tools';

// What a running main is told when the app it runs under comes back on another build: the commands and
// options this build has that the last one launched here did not. A main whose conversation began on
// the old build learnt the old verbs, and a session that skips the skill still reads what it is told.
// Read off the tools (mcp-tools.ts), which hold every verb a session uses and each of its flags, rather
// than the release notes: those are pull request titles, which name no flag, and a local build has none.

// Each tool by name with its parameters' names, as userData's command-surface.json keeps it.
export type CommandSurface = Record<string, string[]>;

const SURFACE_FILE = 'command-surface.json';

export const commandSurface = (tools: readonly DashboardTool[]): CommandSurface =>
  Object.fromEntries(tools.map((tool) => [tool.name, tool.parameters.map((parameter) => parameter.name)]));

function readSurface(value: unknown): CommandSurface | null {
  if (!isRecord(value)) return null;
  const valid = Object.values(value).every((names) => Array.isArray(names) && names.every((name) => typeof name === 'string'));
  return valid ? value as CommandSurface : null;
}

// A line for each verb `before` lacked, with what it does, and for each verb it had, the parameters it lacked.
export function addedLines(tools: readonly DashboardTool[], before: CommandSurface): string[] {
  return tools.flatMap((tool) => {
    const words = tool.words.join(' ');
    const had = before[tool.name];
    if (had === undefined) return [`${words} (${tool.name}): ${tool.description}`];
    const added = tool.parameters.filter((parameter) => !had.includes(parameter.name))
      .map((parameter) => `${parameter.flag ? `--${parameter.name}` : `<${parameter.name}>`}, ${parameter.description}`);
    return added.length === 0 ? [] : [`${words}: ${added.join('; ')}`];
  });
}

// The note, or null for nothing added: the same build again, an older one, or the first launch here,
// which has no build before it to compare with. The record moves to this build whichever it is, so the
// next launch on it says nothing.
export function buildChangeNote(userData: string, version: string, tools: readonly DashboardTool[]): string | null {
  const file = join(userData, SURFACE_FILE);
  let recorded: string | null = null;
  let before: CommandSurface | null = null;
  try {
    recorded = readFileSync(file, 'utf8');
    before = readSurface(JSON.parse(recorded));
  } catch {
    // No record yet, or one that does not parse: read as none.
  }
  const surface = JSON.stringify(commandSurface(tools));
  try {
    if (surface !== recorded) replaceFile(file, surface);
  } catch {
    // Unwritten, the next launch tells main again, which is all it costs.
  }
  const lines = before === null ? [] : addedLines(tools, before);
  if (lines.length === 0) return null;
  return [`The app is on build ${version} now, which added these commands and options (each is also a dashboard MCP tool):`,
    ...lines.map((line) => `  - ${line}`)].join('\n');
}

// The note handed to `tell` for each project's main as its page opens, once a project however often it
// opens; nothing when there is no note.
export function onceAProject(note: string | null, tell: (slot: number, note: string) => void): (slot: number, projectPath: string) => void {
  const told = new Set<string>();
  return (slot, projectPath) => {
    if (note === null || told.has(projectPath)) return;
    told.add(projectPath);
    tell(slot, note);
  };
}
