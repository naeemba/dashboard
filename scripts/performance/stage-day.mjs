// A demo the size of a real day, for `measure.mjs switch`, `day`, `work` and `cards`: ten projects with a remote, two of
// them with this repository's whole board and three worktrees each, a long conversation for each transcript given,
// a `gh` that answers without the network, and sessions that talk to stand-in-model.mjs instead of a model.
// usage: node stage-day.mjs <new demo folder> <model port> <transcript.jsonl>...
/* global process, console, URL */
import { execFileSync } from 'node:child_process';
import { cpSync, copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [target, port, ...transcripts] = process.argv.slice(2);
const demo = path.resolve(target);
if (existsSync(demo)) throw new Error(`${demo} is there already`);
const repository = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const home = path.join(demo, 'home');
const NAMES = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta', 'iota', 'kappa'];
const BIG = 2;
const WORKTREES = 3;
for (const folder of ['home/.dashboard', 'home/.config', 'home/.claude', 'home/bin', 'home/remotes/demo', 'userdata']) mkdirSync(path.join(demo, folder), { recursive: true, mode: 0o700 });
writeFileSync(path.join(home, '.zshrc'), 'export PATH="$HOME/bin:$PATH"\n');
// In ssh's place, a script that serves the bare copies in this folder: a fetch or a push works and never
// reaches the network.
writeFileSync(path.join(home, '.gitconfig'), `[user]\n  name = demo\n  email = demo@example.com\n[core]\n  sshCommand = ${home}/bin/local-ssh\n[safe]\n  bareRepository = all\n`);
writeFileSync(path.join(home, 'bin', 'local-ssh'), `#!/bin/sh\nfor last; do :; done\ncd ${home}/remotes && eval "$last"\n`, { mode: 0o755 });
writeFileSync(path.join(home, 'bin', 'gh'), '#!/bin/sh\ncase "$1 $2" in "repo view") echo https://github.com/demo/project;; *) echo "[]";; esac\n', { mode: 0o755 });
writeFileSync(path.join(home, '.claude', 'settings.json'), JSON.stringify({ env: { ANTHROPIC_BASE_URL: `http://127.0.0.1:${port}`, ANTHROPIC_API_KEY: 'stand-in', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' } }));
const conversations = {};
const pages = NAMES.map((name, index) => {
  const folder = path.join(home, 'projects', name);
  mkdirSync(path.join(folder, '.dashboard'), { recursive: true });
  copyFileSync(path.join(repository, 'README.md'), path.join(folder, 'README.md'));
  const board = path.join(folder, '.dashboard', 'board');
  if (index < BIG) cpSync(path.join(repository, '.dashboard', 'board'), board, { recursive: true });
  else {
    mkdirSync(path.join(board, 'cards'), { recursive: true });
    for (const card of readdirSync(path.join(repository, '.dashboard', 'board', 'cards')).slice(0, 40)) copyFileSync(path.join(repository, '.dashboard', 'board', 'cards', card), path.join(board, 'cards', card));
  }
  const git = (...words) => execFileSync('git', words, { cwd: folder, stdio: 'ignore', env: { ...process.env, HOME: home } });
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'init');
  git('clone', '-q', '--bare', '.', path.join(home, 'remotes', 'demo', `${name}.git`));
  git('remote', 'add', 'origin', `git@github.com:demo/${name}.git`); git('fetch', '-q', 'origin'); git('branch', '-q', '-u', 'origin/main'); git('remote', 'set-head', 'origin', 'main');
  if (index < BIG) for (let count = 1; count <= WORKTREES; count++) git('worktree', 'add', '-q', '-b', `task-${count}`, `${folder}.worktrees/task-${count}`);
  const transcript = transcripts[index];
  if (transcript !== undefined) {
    const slug = folder.replace(/[^a-zA-Z0-9]/g, '-');
    mkdirSync(path.join(home, '.claude', 'projects', slug), { recursive: true });
    copyFileSync(transcript, path.join(home, '.claude', 'projects', slug, path.basename(transcript)));
    conversations[folder] = path.basename(transcript, '.jsonl');
  }
  return { path: folder, mode: 'terminals', focused: 0, names: [], claude: [] };
});
writeFileSync(path.join(home, '.dashboard', 'projects.yaml'), '[]\n');
writeFileSync(path.join(demo, 'session-5.json'), JSON.stringify({ pages, activeIndex: 0 }));
writeFileSync(path.join(demo, 'chat-sessions-long.json'), JSON.stringify(conversations));
writeFileSync(path.join(demo, 'chat-sessions-none.json'), '{}');
console.log(`staged ${demo}: ${pages.length} projects, ${Object.keys(conversations).length} long conversations`);
