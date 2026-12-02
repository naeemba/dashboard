import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isInside } from '../panes/shell-directory';
import { sharedToolingGuard, writesSharedTooling } from './shared-tooling-guard';

const home = os.homedir();
const claude = path.join(home, '.claude');
const project = path.resolve('/work/p');
const checkout = path.resolve('/work/p.main');
// ~/.claude/workflows links into the review loop's checkout, ~/.claude/rules into a dotfiles repository.
const links: Record<string, string> = {
  [path.join(claude, 'workflows')]: path.resolve('/loop/workflows'),
  [path.join(claude, 'rules')]: path.resolve('/dotfiles/claude/rules'),
};
const realPath = (file: string) => {
  const link = Object.keys(links).find((each) => isInside(file, each));
  return link === undefined ? file : path.join(links[link], path.relative(link, file));
};
const disk = { claude, realPath, linkTargets: () => Object.values(links), ownFolders: () => [project, checkout] };
const memory = (folder: string) => path.join(claude, 'projects', folder.replace(/[^a-zA-Z0-9]/g, '-'), 'memory', 'a.md');

const writes = (toolName: string, toolInput: object) => writesSharedTooling(toolName, toolInput, project, disk);
const runs = (command: string) => writes('Bash', { command });

describe('shared-tooling guard', () => {
  it('refuses a file tool writing under ~/.claude or into where its links point', () => {
    expect(writes('Write', { file_path: path.join(claude, 'workflows', 'pr-loop.js') })).toBe(true);
    expect(writes('Edit', { file_path: path.resolve('/loop/workflows/pr-loop.js') })).toBe(true);
    expect(writes('Edit', { file_path: path.resolve('/dotfiles/claude/rules/naming.md') })).toBe(true);
    expect(writes('NotebookEdit', { notebook_path: path.join(claude, 'a.ipynb') })).toBe(true);
    expect(writes('Write', { file_path: memory('/work/other') })).toBe(true);
    expect(sharedToolingGuard('Write', { file_path: path.join(claude, 'settings.json') }, project, disk)?.hookSpecificOutput.permissionDecisionReason).toContain('your main');
  });

  it('refuses a memory folder that is a link into the shared tooling', () => {
    const linked = { ...disk, realPath: (file: string) => (isInside(file, path.dirname(memory(project))) ? path.resolve('/loop/workflows/pr-loop.js') : file), linkTargets: () => [path.resolve('/loop/workflows')] };
    expect(writesSharedTooling('Write', { file_path: memory(project) }, project, linked)).toBe(true);
  });

  it("lets through the session's own memory, its project's files and every other tool", () => {
    expect(writes('Write', { file_path: memory(project) })).toBe(false);
    expect(writes('Edit', { file_path: memory(checkout) })).toBe(false);
    expect(writes('Write', { file_path: path.join(project, 'src', 'a.ts') })).toBe(false);
    expect(writes('Write', {})).toBe(false);
    expect(writes('Read', { file_path: path.join(claude, 'workflows', 'pr-loop.js') })).toBe(false);
    expect(runs(`mkdir -p ${path.dirname(memory(project))}`)).toBe(false);
  });

  it('refuses a shell command writing there, behind a cd or inside sh -c too', () => {
    expect(runs("sed -i 's/a/b/' ~/.claude/workflows/pr-loop.js")).toBe(true);
    expect(runs('cd ~/.claude/workflows && sed -i.bak s/a/b/ pr-loop.js')).toBe(true);
    expect(runs('echo {} > $HOME/.claude/settings.json')).toBe(true);
    expect(runs('echo x >> "${HOME}/.claude/rules/a.md"')).toBe(true);
    expect(runs('printf x 2> ~/.claude/error.log')).toBe(true);
    expect(runs('cat a | tee -a ~/.claude/CLAUDE.md')).toBe(true);
    expect(runs('cp a.js ~/.claude/workflows/')).toBe(true);
    expect(runs('mv ~/.claude/rules/x.md /tmp/x.md')).toBe(true);
    expect(runs(`rm -rf ${path.resolve('/loop/workflows/old.js')}`)).toBe(true);
    expect(runs("perl -pi -e 's/a/b/' ~/.claude/rules/x.md")).toBe(true);
    expect(runs("bash -c 'touch ~/.claude/a'")).toBe(true);
    expect(runs('cp -t ~/.claude/workflows a.js b.js')).toBe(true);
    expect(runs('cp --target-directory=$HOME/.claude/rules a.md')).toBe(true);
    expect(runs('install -t~/.claude/rules a.md')).toBe(true);
    expect(runs('ln -s --target-directory ~/.claude/rules a.md')).toBe(true);
  });

  it('lets a shell command read there, and write elsewhere what it read', () => {
    expect(runs('cat ~/.claude/workflows/pr-loop.js')).toBe(false);
    expect(runs('grep -r loop ~/.claude > /tmp/out')).toBe(false);
    expect(runs('diff ~/.claude/a b 2>&1')).toBe(false);
    expect(runs('ls ~/.claude >/dev/null')).toBe(false);
    expect(runs("sed 's/a/b/' ~/.claude/rules/x.md")).toBe(false);
    expect(runs('cp ~/.claude/workflows/pr-loop.js /tmp/')).toBe(false);
    expect(runs('ln -s ~/.claude/rules ./rules')).toBe(false);
    expect(runs('cp ~/.claude/a -t')).toBe(false);
  });
});
