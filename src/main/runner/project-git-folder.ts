import { statSync } from 'node:fs';
import path from 'node:path';
import { realPlace } from '../app/real-path';
import type { KeptRows } from '../records/state';
import { readGitFacts } from '../sandbox/git-facts';

// Whose git folder a project's agents may write in, kept from before any of them ran. What git says now
// is not enough: main can write in the project, so it can make `.git` name another project's, and the
// next start would open that one and could delete its unpushed branches (sandbox's Known gaps).
//
// A `.git` folder in the project itself is always its own. Any other place (a submodule's, a folder kept
// apart, a repository above the project) is believed the first time and compared from then on. Null for a
// project in no repository, which is kept as well: its agent could make a `.git` that names another's.
export async function projectGitFolder(project: string, kept: KeptRows): Promise<string | null> {
  const folder = realPlace(project);
  const facts = await readGitFacts(folder, { withSubmodules: false });
  const found = facts === null ? null : realPlace(facts.shared);
  const isInProject = found === path.join(folder, '.git') && statSync(found).isDirectory();
  // Read only now, with nothing awaited before the write: two starts at once would lose one's.
  const known = kept.read();
  const before = known[folder];
  if (!isInProject && (typeof before === 'string' || before === null)) return before;
  if (before !== found) kept.write({ ...known, [folder]: found });
  return found;
}
