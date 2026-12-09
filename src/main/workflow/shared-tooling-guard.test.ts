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

  it('lets through its own memory when ~/.claude/projects is a link', () => {
    const projects = path.resolve('/dotfiles/claude/projects');
    const linked = { ...disk, realPath: (file: string) => file.replace(path.join(claude, 'projects'), projects), linkTargets: () => [projects] };
    expect(writesSharedTooling('Write', { file_path: memory(project) }, project, linked)).toBe(false);
    expect(writesSharedTooling('Write', { file_path: memory('/work/other') }, project, linked)).toBe(true);
  });

  it('refuses a memory folder linked to another folder that ends the same way', () => {
    const elsewhere = path.resolve('/loop/workflows/projects/-work-p/memory');
    const linked = { ...disk, realPath: (file: string) => file.replace(path.dirname(memory(project)), elsewhere), linkTargets: () => [path.resolve('/loop/workflows')] };
    expect(writesSharedTooling('Write', { file_path: memory(project) }, project, linked)).toBe(true);
  });

  it("lets through the session's own memory, its project's files and every other tool", () => {
    expect(writes('Write', { file_path: memory(project) })).toBe(false);
    expect(writes('Edit', { file_path: memory(checkout) })).toBe(false);
    expect(writes('Write', { file_path: path.join(project, 'src', 'a.ts') })).toBe(false);
    expect(writes('Write', {})).toBe(false);
    expect(writes('Read', { file_path: path.join(claude, 'workflows', 'pr-loop.js') })).toBe(false);
    expect(runs(`mkdir -p "${path.dirname(memory(project))}"`)).toBe(false);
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
    expect(runs(`rm -rf "${path.resolve('/loop/workflows/old.js')}"`)).toBe(true);
    expect(runs("perl -pi -e 's/a/b/' ~/.claude/rules/x.md")).toBe(true);
    expect(runs("bash -c 'touch ~/.claude/a'")).toBe(true);
    expect(runs(String.raw`sh -c "rm \"$HOME/.claude/x\""`)).toBe(true);
    expect(runs(String.raw`bash -c "rm ~/.cl\\aude/x"`)).toBe(true);
    expect(runs(String.raw`powershell -Command "rm \"$HOME\.claude\x\""`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Remove-Item -Recurse $env:USERPROFILE\.claude\rules'`)).toBe(true);
    expect(runs(String.raw`cmd //c "rd /s /q %USERPROFILE%\.claude\rules"`)).toBe(true);
    expect(runs(String.raw`cmd /c "DEL %userprofile%\.claude\settings.json"`)).toBe(true);
    expect(runs('rm -rf "$USERPROFILE/.claude/rules"')).toBe(true);
    expect(runs(String.raw`pwsh -c 'ri -r $env:USERPROFILE\.claude\rules'`)).toBe(true);
    expect(runs(String.raw`cmd //c "move %USERPROFILE%\.claude\rules x"`)).toBe(true);
    expect(runs(String.raw`cmd //c "rd /s /q %USERPROFILE%\work\old"`)).toBe(false);
    expect(runs("pwsh -c 'Remove-Item -Recurse ${env:USERPROFILE}\\.claude\\rules'")).toBe(true);
    expect(runs(String.raw`pwsh -c 'Copy-Item evil.md $env:USERPROFILE\.claude\rules\'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Copy-Item -Destination $env:USERPROFILE\.claude\rules evil.md'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Copy-Item evil.md -Destination:$env:USERPROFILE\.claude\rules'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Copy-Item evil.md -Destination: $env:USERPROFILE\.claude\rules'`)).toBe(true);
    expect(runs(String.raw`cmd //c "copy evil.md %USERPROFILE%\.claude\rules"`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Copy-Item -Filter *.md src $env:USERPROFILE\.claude\rules'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Copy-Item -Path:evil.md $env:USERPROFILE\.claude\rules'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Copy-Item $env:USERPROFILE\.claude\rules -Path evil.md'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Copy-Item /evil $env:USERPROFILE\.claude\rules'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Copy-Item -Des $env:USERPROFILE\.claude\rules evil.md'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Remove-Item -Recurse -Path:$env:USERPROFILE\.claude\rules'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Out-File -FilePath:$env:USERPROFILE\.claude\x'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Set-Content -Path:$env:USERPROFILE\.claude\settings.json x'`)).toBe(true);
    expect(runs(String.raw`cmd //c "xcopy %USERPROFILE%\.claude\rules backup /s"`)).toBe(false);
    expect(runs(String.raw`cmd //c "robocopy src %USERPROFILE%\.claude\rules *.md /e"`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'Set-Content $env:USERPROFILE\.claude\settings.json x'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'New-Item -ItemType File $env:USERPROFILE\.claude\rules\x.md'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'New-Item -Path $env:USERPROFILE -Name .claude\rules\evil.md -ItemType File'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'New-Item -Path:$env:USERPROFILE -Name:.claude\settings.json -Value x'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'md -Path $env:USERPROFILE -Name .claude\rules\x'`)).toBe(true);
    expect(runs(String.raw`pwsh -c 'mkdir -Path $env:USERPROFILE -Name .claude\rules\x'`)).toBe(true);
    expect(runs(String.raw`cmd //c "md %USERPROFILE%\.claude\x"`)).toBe(true);
    expect(runs('cp -t ~/.claude/workflows a.js b.js')).toBe(true);
    expect(runs('cp --target-directory=$HOME/.claude/rules a.md')).toBe(true);
    expect(runs('cp a --target-directory="$HOME/.claude"')).toBe(true);
    expect(runs(`install -t'${claude}/rules' a.md`)).toBe(true);
    expect(runs('install -t~/.claude/rules a.md')).toBe(true);
    expect(runs('ln -s --target-directory ~/.claude/rules a.md')).toBe(true);
    expect(runs('cp -rt ~/.claude/skills/x a b')).toBe(true);
    expect(runs('rsync -t a.js ~/.claude/workflows/pr-loop.js')).toBe(true);
    expect(runs('echo x >| ~/.claude/a')).toBe(true);
    expect(runs('cd ~/.claude && ln -s /tmp/rules')).toBe(true);
    expect(runs('install -oroot a ~/.claude/x')).toBe(true);
    expect(runs("bash <<'EOF'\nrm ~/.claude/x\nEOF")).toBe(true);
    expect(runs('x=$((1<<3))\ncp a ~/.claude/x')).toBe(true);
    expect(runs('x=$((1<<n))\ncp a ~/.claude/x')).toBe(true);
    expect(runs('x=$((1 << shift))\ncp a ~/.claude/x')).toBe(true);
    expect(runs("bash -s <<'EOF'\nrm ~/.claude/x\nEOF")).toBe(true);
    expect(runs('x=$(( (y & 3) << 2 ))\ncp a ~/.claude/x')).toBe(true);
    expect(runs('x=$(( ((1+2)) << n ))\ncp a ~/.claude/x')).toBe(true);
    expect(runs("bash <<'EOF' 2>&1\nrm ~/.claude/x\nEOF")).toBe(true);
    expect(runs("bash -o pipefail <<'EOF'\nrm ~/.claude/x\nEOF")).toBe(true);
    expect(runs("bash scripts/setup.sh <<'EOF'\nrm ~/.claude/x\nEOF")).toBe(true);
    expect(runs("cd ~/.claude && bash <<'EOF'\ncd /tmp\nEOF\nrm settings.json")).toBe(true);
  });

  it('reads a path with a quote in the middle of a word, and the folder mv is told to move into', () => {
    expect(runs("rm ~/.cl'aude'/x")).toBe(true);
    expect(runs('echo x > ~/".claude"/x')).toBe(true);
    expect(runs('find /tmp -fprint ~/.cl"aude"/list')).toBe(true);
    expect(runs('mv -t ~/.claude/rules a.md')).toBe(true);
    expect(runs('mv -t~/.claude/rules a.md')).toBe(true);
    expect(runs('mv --target-directory=~/.claude/rules a.md')).toBe(true);
    expect(runs("mv -f --target-directory '$HOME/.claude/rules' a.md")).toBe(true);
    expect(runs('mv -t /tmp ~/.claude/rules/a.md')).toBe(true);
    expect(runs('mv -t /tmp a.md')).toBe(false);
  });

  it('reads a word as the shell does: a backslash escape, a quote mid-word, a quoted verb or wrapper', () => {
    expect(runs('rm ~/.cl\\aude/settings.json')).toBe(true);
    expect(runs('rm -rf \\\n~/.claude/workflows/old.js')).toBe(true);
    expect(runs('rm ~/.cl\\\naude/x')).toBe(true);
    expect(runs('touch "$HOME"/.claude/x')).toBe(true);
    expect(runs('cp a "$HOME"/.claude/x')).toBe(true);
    expect(runs('cp a ~/".claude"/x')).toBe(true);
    expect(runs('cp -t"$HOME"/.claude a')).toBe(true);
    expect(runs('mv a --target-directory=$HOME/.claude')).toBe(true);
    expect(runs('"rm" ~/.claude/x')).toBe(true);
    expect(runs("r'm' ~/.claude/x")).toBe(true);
    expect(runs('"/bin/rm" ~/.claude/x')).toBe(true);
    expect(runs('"sudo" rm ~/.claude/x')).toBe(true);
    expect(runs('env A={x} B={y} rm ~/.claude/x')).toBe(true);
    expect(runs('timeout ${T} rm ~/.claude/x')).toBe(true);
    expect(runs('env A=(x) B=(y) rm ~/.claude/x')).toBe(true);
    expect(runs('env A="x y" rm ~/.claude/x')).toBe(true);
    expect(runs('sudo -u "a b" rm ~/.claude/x')).toBe(true);
    expect(runs('\\\n  rm ~/.claude/x')).toBe(true);
    expect(runs('cp -t \\\n  ~/.claude a')).toBe(true);
    expect(runs('echo a\\ #; rm -rf ~/.claude/x')).toBe(true);
    expect(runs("echo a \\\n#'\nrm -rf ~/.claude/x\n#'")).toBe(true);
  });

  it('refuses a write behind time, stdbuf, xargs or find', () => {
    expect(runs('time -p cp a ~/.claude/x')).toBe(true);
    expect(runs('stdbuf -oL tee ~/.claude/x')).toBe(true);
    expect(runs('ls | xargs -n 1 -I {} cp {} ~/.claude/rules/')).toBe(true);
    expect(runs("xargs -0 bash -c 'touch ~/.claude/a'")).toBe(true);
    expect(runs('find ~/.claude/rules -name "*.bak" -delete')).toBe(true);
    expect(runs('cd ~/.claude && find . -name x -exec rm {} \\;')).toBe(true);
    expect(runs("find ~/.claude -type f -exec sed -i 's/a/b/' {} +")).toBe(true);
    expect(runs("find /tmp -name x -exec sh -c 'echo > ~/.claude/a' \\;")).toBe(true);
    expect(runs('cd ~/.claude && find -delete')).toBe(true);
    expect(runs('find ~/.claude/rules -name x -execdir rm x \\;')).toBe(true);
    expect(runs('find /tmp -fprint ~/.claude/list')).toBe(true);
    expect(runs("find ~/.claude -name '*.md' -exec sed -i 's/a + b/c/' {} \\;")).toBe(true);
    expect(runs("find ~/.claude -exec sh -c 'echo $((1 + 2)) > ~/.claude/x' \\;")).toBe(true);
    expect(runs('time ( rm ~/.claude/x )')).toBe(true);
    expect(runs('time { rm ~/.claude/x; }')).toBe(true);
    expect(runs('time (cd ~/.claude && rm settings.json)')).toBe(true);
    expect(runs('/usr/bin/time -v cp a ~/.claude/x')).toBe(true);
    expect(runs('command time -v cp a ~/.claude/x')).toBe(true);
    expect(runs("find ~/.claude -name '*.bak' -exec rm '{}' +")).toBe(true);
    expect(runs('find ~/.claude -exec rm "{}" +')).toBe(true);
    expect(runs('/usr/bin/time -o ~/.claude/settings.json ls')).toBe(true);
    expect(runs('/usr/bin/time --output=~/.claude/x ls')).toBe(true);
    expect(runs('time -vo ~/.claude/x ls')).toBe(true);
    expect(runs('/usr/bin/time -o~/.claude/settings.json ls')).toBe(true);
    expect(runs('time -vo~/.claude/workflows/pr-loop.js ls')).toBe(true);
    expect(runs('time --output ~/.claude/x ls')).toBe(true);
    expect(runs('time --output="$HOME/.claude/settings.json" ls')).toBe(true);
    expect(runs('time -o"$HOME/.claude/settings.json" ls')).toBe(true);
    expect(runs('time -f %e -o ~/.claude/x ls')).toBe(true);
  });

  it('lets find, xargs and time read there', () => {
    expect(runs('find ~/.claude -name "*.md" -exec cat {} +')).toBe(false);
    expect(runs('find ~/.claude -name "*.md" | xargs grep loop')).toBe(false);
    expect(runs('find /tmp -name x -exec rm {} +')).toBe(false);
    expect(runs('time ls ~/.claude')).toBe(false);
    expect(runs('time find ~/.claude')).toBe(false);
    expect(runs('time -o /tmp/report ls ~/.claude')).toBe(false);
  });

  it('closes a heredoc at a quoted, escaped or dashed word', () => {
    expect(runs("cat <<'END-X' > notes.md\necho x > ~/.claude/a\nEND-X")).toBe(false);
    expect(runs('cat <<"EOF" > notes.md\necho x > ~/.claude/a\nEOF')).toBe(false);
    expect(runs('cat <<\\EOF > notes.md\necho x > ~/.claude/a\nEOF')).toBe(false);
    expect(runs('cat <<END-X > notes.md\nhi\nEND-X\nrm ~/.claude/b')).toBe(true);
    expect(runs('cat <<1EOF > notes.md\nhi\n1EOF\nrm ~/.claude/b')).toBe(true);
    expect(runs('echo "a <<EOF b"\nrm ~/.claude/b')).toBe(true);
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
    expect(runs("perl -Ilib s.pl ~/.claude/rules/x.md")).toBe(false);
    expect(runs('ln -s ~/.claude/rules')).toBe(false);
    expect(runs("bash <<'EOF'\ncd ~/.claude\nEOF\nrm -rf dist")).toBe(false);
    expect(runs('cd ~/.claude/rules && (( n > 3 )) && ls')).toBe(false);
    expect(runs('cd ~/.claude/rules && [[ "$a" > b ]] && ls')).toBe(false);
  });

  it('reads no write in a quoted message or a heredoc body', () => {
    expect(runs('git commit -m "Refuse echo > ~/.claude/settings.json"')).toBe(false);
    expect(runs("gh pr create --body \"$(cat <<'EOF'\n~/.claude/rules -> /dotfiles/claude/rules\nEOF\n)\"")).toBe(false);
    expect(runs('cat <<EOF > notes.md\necho x > ~/.claude/a\nEOF\nrm ~/.claude/b')).toBe(true);
  });
});
