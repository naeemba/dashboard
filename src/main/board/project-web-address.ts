import { projectForge, type Forge } from '../app/forge';
import type { runProgram } from '../app/git';

// A pull request's address built from its project's web address and its number, for a card main has
// asked gh nothing about since the restart (merged, a day in Done, Cancelled): its last answer held
// the address, and without it the card's Pull request field had nothing to open.

export type ProjectWebAddress = { forge: Forge; url: string };

export function pullRequestAddress(project: ProjectWebAddress, number: number): string {
  return project.forge === 'gitlab' ? `${project.url}/-/merge_requests/${number}` : `${project.url}/pull/${number}`;
}

// The forge's own answer rather than the remote's URL rewritten: an ssh host alias (git@github.com-p:me/x)
// names no web address. Throws when the CLI cannot answer.
export async function projectWebAddress(run: typeof runProgram, folder: string, timeout: number): Promise<ProjectWebAddress> {
  const forge = await projectForge(folder, run);
  const url = forge === 'gitlab'
    ? String((JSON.parse(await run('glab', ['repo', 'view', '--output', 'json'], folder, { timeout })) as { web_url?: unknown }).web_url ?? '')
    : (await run('gh', ['repo', 'view', '--json', 'url', '--jq', '.url'], folder, { timeout })).trim();
  if (!url) throw new Error(`${forge} named no web address for ${folder}`);
  return { forge, url: url.replace(/\/+$/, '') };
}

// Each project's web address asked once and kept, read synchronously by board:read: the first read
// asks, says null, and `changed` has the board read again once the answer is in. A failed ask is
// forgotten, so the next read asks again rather than leaving every address missing until a restart.
export function projectWebAddresses(
  lookUp: (projectPath: string) => Promise<ProjectWebAddress>, changed: (projectPath: string) => void,
): (projectPath: string, number: number) => string | null {
  const known = new Map<string, ProjectWebAddress | 'asking'>();
  return (projectPath, number) => {
    const held = known.get(projectPath);
    if (held === undefined) {
      known.set(projectPath, 'asking');
      lookUp(projectPath).then((address) => {
        known.set(projectPath, address);
        changed(projectPath);
      }, () => known.delete(projectPath));
    }
    return held === undefined || held === 'asking' ? null : pullRequestAddress(held, number);
  };
}
