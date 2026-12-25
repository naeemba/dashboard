import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isRecord } from '../../shared/app/is-record';
import { replaceFile } from '../app/replace-file';
import { isCommandOn } from '../../shared/features/features';
import { informationOnly, type MainNotice } from '../messages/notice';
import { DASHBOARD_TOOLS, type DashboardTool } from './mcp-tools';

// What a running main is told when the app it runs under comes back on another build: the commands and
// options this build has that the build its project's main last opened on did not. A main whose
// conversation began on the old build learnt the old verbs, and a session that skips the skill still
// reads what it is told. Read off the tools (mcp-tools.ts), which hold every verb a session uses and each
// of its flags, rather than the release notes: those are pull request titles, which name no flag, and a
// local build has none.

// Each tool by name with its parameters' names.
export type CommandSurface = Record<string, string[]>;

const SURFACE_FILE = 'command-surface.json';

export const commandSurface = (tools: readonly DashboardTool[]): CommandSurface =>
  Object.fromEntries(tools.map((tool) => [tool.name, tool.parameters.map((parameter) => parameter.name)]));

function readSurface(value: unknown): CommandSurface | null {
  if (!isRecord(value)) return null;
  const valid = Object.values(value).every((names) => Array.isArray(names) && names.every((name) => typeof name === 'string'));
  return valid ? value as CommandSurface : null;
}

// userData's command-surface.json: each project's surface by its path, as its main last opened on it.
// What a main knows is its own conversation's, so one project's page opening never moves another's.
function readRecord(file: string): Record<string, CommandSurface> {
  try {
    const value: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (!isRecord(value)) return {};
    return Object.fromEntries(Object.entries(value).flatMap(([projectPath, surface]) => {
      const read = readSurface(surface);
      return read === null ? [] : [[projectPath, read]];
    }));
  } catch {
    // No record yet, or one that does not parse: read as none.
    return {};
  }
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

// The note for the main of the project at `projectPath` as its page opens, or null for nothing added:
// the same build again, an older one, a project with no record yet (no build before it to compare
// with), or a main that starts a new conversation (`resumes` false), whose prompt is this build's.
// The project's record moves to this build whichever it is, so it is told once. It holds every tool of
// `tools`, those of a feature that is off too, or turning one on would be told as a new build's.
export function buildChangeNote(
  userData: string, projectPath: string, version: string, tools: readonly DashboardTool[], resumes: boolean,
): string | null {
  const file = join(userData, SURFACE_FILE);
  const record = readRecord(file);
  const before = record[projectPath];
  const surface = commandSurface(tools);
  try {
    if (JSON.stringify(before) !== JSON.stringify(surface)) replaceFile(file, JSON.stringify({ ...record, [projectPath]: surface }));
  } catch {
    // Unwritten, the next opening of the page tells main again, which is all it costs.
  }
  const lines = before === undefined || !resumes ? [] : addedLines(tools.filter((tool) => isCommandOn(tool.words[0], projectPath)), before);
  if (lines.length === 0) return null;
  return [`The app is on build ${version} now, which added these commands and options (each is also a dashboard MCP tool):`,
    ...lines.map((line) => `  - ${line}`)].join('\n');
}

// The note told as a page opens, held for its main until the next message that wakes it.
export const buildChangeTeller = (userData: string, version: string, tell: (slot: number, notice: MainNotice) => void) =>
  (slot: number, projectPath: string, resumes: boolean): void => {
    const note = buildChangeNote(userData, projectPath, version, DASHBOARD_TOOLS, resumes);
    if (note !== null) tell(slot, informationOnly(note));
  };
