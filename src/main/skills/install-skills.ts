import { rmdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { readText } from '../app/missing-file';
import { replaceFileIfChanged } from '../app/replace-file';
import { installCreateTask } from '../board/create-task-install';
import { installBoardGuard } from '../board/board-guard-install';
import { failureLine } from '../command/failure-line';
import { ADOPT_DOCS_SKILL } from './adopt-docs-skill';
import { DASHBOARD_BROWSER_SKILL } from './dashboard-browser-skill';
import { DASHBOARD_PAGES_SKILL } from './dashboard-pages-skill';
import { skillFile, skillFolder } from './skill-folder';
import { START_TASK_SKILL } from './start-task-skill';
import { isGuideOn } from '../../shared/features/features';

// The skills that are one SKILL.md and nothing else, by the name of their slash command.
const TEXT_SKILLS = {
  'adopt-docs': ADOPT_DOCS_SKILL,
  'dashboard-browser': DASHBOARD_BROWSER_SKILL,
  'dashboard-pages': DASHBOARD_PAGES_SKILL,
  'start-task': START_TASK_SKILL,
} as const;

// Every skill the app puts under ~/.claude/skills, refreshed from this build at each launch. Answers
// a line to log for each one it could not write: a failure costs that skill, never the launch or
// the other skills. `buildFolder` holds create-task-cli-entry.js, the program /create-task runs.
export function installSkills(home: string, buildFolder: string): string[] {
  const lines: string[] = [];
  const createTask = isGuideOn('create-task', null) ? installCreateTask(home, path.join(buildFolder, 'create-task-cli-entry.js')) : null;
  if (createTask !== null) lines.push(createTask);
  const guard = installBoardGuard(home, path.join(buildFolder, 'board-cli-entry.js'));
  if (guard !== null) lines.push(guard);
  for (const [name, text] of Object.entries(TEXT_SKILLS) as [keyof typeof TEXT_SKILLS, string][]) {
    if (!isGuideOn(name, null)) continue;
    try {
      replaceFileIfChanged(skillFile(home, name), text);
    } catch (error: unknown) {
      lines.push(`${name} not installed: ${failureLine(error)}`);
    }
  }
  const retired = removeWorkCard(home);
  if (retired !== null) lines.push(retired);
  return lines;
}

// How every /work-card the app wrote began, from its first build (2026-11-16) to its last.
const WORK_CARD_OPENING = '---\nname: work-card\ndescription: Work the board card with this id';

// /start-task took over the ship's work (skills-decision-4), so the app's old /work-card is removed,
// leaving no stale copy a person could still type. Only the app's own: a work-card skill of the
// person's, or any file they put beside it, is left. Answers a line to log when it could not.
function removeWorkCard(home: string): string | null {
  const file = skillFile(home, 'work-card');
  try {
    if (!(readText(file) ?? '').startsWith(WORK_CARD_OPENING)) return null;
    rmSync(file);
  } catch (error: unknown) {
    return `work-card not removed: ${failureLine(error)}`;
  }
  try {
    rmdirSync(skillFolder(home, 'work-card'));
  } catch {
    // Not empty: the person's own files stay, and their folder with them.
  }
  return null;
}
