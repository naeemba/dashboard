import { createHash } from 'node:crypto';
import { rmdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { readText } from '../app/missing-file';
import { replaceFileIfChanged } from '../app/replace-file';
import { readRecord } from '../app/record-file';
import { textValues } from '../../shared/app/is-record';
import { installCreateTask } from '../board/create-task-install';
import { installBoardGuard } from '../board/board-guard-install';
import { failureLine } from '../command/failure-line';
import { ADOPT_DOCS_SKILL } from './adopt-docs-skill';
import { DASHBOARD_BROWSER_SKILL } from './dashboard-browser-skill';
import { DASHBOARD_PAGES_SKILL } from './dashboard-pages-skill';
import type { AppSkill } from './hidden-skills';
import { skillFile, skillFolder } from './skill-folder';
import { isGuideOn } from '../../shared/features/features';

// The skills that are one SKILL.md and nothing else, by the name of their slash command.
const TEXT_SKILLS: Record<Exclude<AppSkill, 'create-task'>, string> = {
  'adopt-docs': ADOPT_DOCS_SKILL,
  'dashboard-browser': DASHBOARD_BROWSER_SKILL,
  'dashboard-pages': DASHBOARD_PAGES_SKILL,
};

// In userData: the hash of each of those as the app last wrote it, by name. It is how a copy an older
// build wrote is told from one the person changed, when a feature turned off takes its skill away.
const WRITTEN_FILE = 'skills-written.json';
const hashOf = (text: string): string => createHash('sha256').update(text).digest('hex');

// Every skill the app puts under ~/.claude/skills, refreshed from this build each time skillRefresh says
// so (skills-decision-6), one of a feature that is off for every project taken away. Answers
// a line to log for each one it could not write: a failure costs that skill, never the launch or
// the other skills. `buildFolder` holds create-task-cli-entry.js, the program /create-task runs.
export function installSkills(home: string, buildFolder: string, userData: string): string[] {
  const lines: string[] = [];
  const createTask = isGuideOn('create-task', null) ? installCreateTask(home, path.join(buildFolder, 'create-task-cli-entry.js')) : null;
  if (createTask !== null) lines.push(createTask);
  const guard = installBoardGuard(home, path.join(buildFolder, 'board-cli-entry.js'));
  if (guard !== null) lines.push(guard);
  const writtenFile = path.join(userData, WRITTEN_FILE);
  const written = textValues(readRecord(writtenFile));
  for (const [name, text] of Object.entries(TEXT_SKILLS) as [Exclude<AppSkill, 'create-task'>, string][]) {
    if (!isGuideOn(name, null)) {
      const failed = removeOwnSkill(home, name, (found) => found === text || hashOf(found) === written[name]);
      if (failed !== null) lines.push(failed);
      continue;
    }
    try {
      replaceFileIfChanged(skillFile(home, name), text);
      written[name] = hashOf(text);
    } catch (error: unknown) {
      lines.push(`${name} not installed: ${failureLine(error)}`);
    }
  }
  for (const [name, isOwn] of Object.entries(RETIRED_SKILLS)) {
    const failed = removeOwnSkill(home, name, (found) => isOwn(found, written[name]));
    // The record goes with the file, so a copy the person puts back later is theirs and stays.
    if (failed === null) delete written[name];
    else lines.push(failed);
  }
  try {
    replaceFileIfChanged(writtenFile, JSON.stringify(written));
  } catch (error: unknown) {
    lines.push(`the skills written not recorded: ${failureLine(error)}`);
  }
  return lines;
}

// The skills the app no longer installs (skills-decision-7), by how a copy it wrote is told, so no stale
// one is left for a person to type. /work-card is older than the record of hashes: only its opening tells.
// A /start-task from 2.x, which kept no record, cannot be told from an edited one and is left.
const RETIRED_SKILLS: Record<string, (found: string, writtenHash: string | undefined) => boolean> = {
  'work-card': (found) => found.startsWith('---\nname: work-card\ndescription: Work the board card with this id'),
  'start-task': (found, writtenHash) => hashOf(found) === writtenHash,
};

// Takes away a skill whose text `isOwn` says the app wrote. One of the person's by that name, or that
// they changed, is left, and so is any file they put beside it. Answers a line to log when it could not.
function removeOwnSkill(home: string, name: string, isOwn: (text: string) => boolean): string | null {
  const file = skillFile(home, name);
  try {
    const found = readText(file);
    if (found === null || !isOwn(found)) return null;
    rmSync(file);
  } catch (error: unknown) {
    return `${name} not removed: ${failureLine(error)}`;
  }
  try {
    rmdirSync(skillFolder(home, name));
  } catch {
    // Not empty: the person's own files stay, and their folder with them.
  }
  return null;
}
