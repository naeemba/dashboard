// node scripts/performance/checkout-sync.mjs [cards] [runs]: how long bringing a checkout up to date with its
// remote holds the thread, on a board of that many cards in a temporary repository. Each run, 40 cards
// changed on the remote and one card has an edit in the checkout.
/* global process, performance, console, setImmediate */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { loadavg, tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'vite';

const cards = Number(process.argv[2] ?? 860);
const runs = Number(process.argv[3] ?? 6);
const CHANGED_ELSEWHERE = 40;

Object.assign(process.env, {
  GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com',
  GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null',
});
const server = await createServer({ configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
// One server, so the cards read here are known to the sync, as they are in the app.
const load = (file) => server.ssrLoadModule(path.resolve(import.meta.dirname, '../../src/main/board', file));
const { updateCheckout } = await load('board-sync-git.ts');
const { peekBoard, writeBoard } = await load('board-store.ts');

const folder = mkdtempSync(path.join(tmpdir(), 'checkout-sync-'));
const [remote, checkout, elsewhere] = ['remote.git', 'checkout', 'elsewhere'].map((name) => path.join(folder, name));
const git = (cwd, ...words) => execFileSync('git', words, { cwd, encoding: 'utf8' }).trim();
const isoNow = () => new Date().toISOString();

function push(from, message) {
  git(from, 'add', '-A');
  git(from, 'commit', '--quiet', '-m', message);
  git(from, 'push', '--quiet', 'origin', 'HEAD:main');
}

function describe(projectPath, indexes, text) {
  const board = peekBoard(projectPath);
  const all = board.columns.flatMap((column) => column.cards).sort((first, second) => (first.id < second.id ? -1 : 1));
  for (const index of indexes) Object.assign(all[index % all.length], { notes: `${text}\n${'A line of a card. '.repeat(110)}`, updatedAt: isoNow() });
  writeBoard(projectPath, board);
}

const threadTime = () => { const { user, system } = process.threadCpuUsage(); return (user + system) / 1000; };

// The longest the thread was held while `bringUp` ran: the longest gap between two turns of the event loop, and
// the most processor time one took, which a busy machine stretches less.
async function longestHold(bringUp) {
  let longest = 0;
  let longestWork = 0;
  let last = performance.now();
  let lastWork = threadTime();
  let isDone = false;
  const turn = () => {
    const now = performance.now();
    longest = Math.max(longest, now - last);
    last = now;
    const work = threadTime();
    longestWork = Math.max(longestWork, work - lastWork);
    lastWork = work;
    if (!isDone) setImmediate(turn);
  };
  setImmediate(turn);
  const started = performance.now();
  const answer = await bringUp();
  const took = performance.now() - started;
  await new Promise((resolve) => { setImmediate(resolve); });
  isDone = true;
  return { answer, longest, longestWork, took };
}

try {
  git(folder, 'init', '--quiet', '--bare', '-b', 'main', remote);
  git(folder, 'clone', '--quiet', remote, checkout);
  git(checkout, 'checkout', '--quiet', '-B', 'main');
  const names = ['Todo', 'Doing', 'Done'];
  const card = (index) => ({ id: `${String(index).padStart(8, '0')}-card`, title: `Card ${index}`, notes: '', priority: 'medium', parent: null, createdAt: isoNow(), updatedAt: isoNow() });
  const all = Array.from({ length: cards }, (_, index) => card(index));
  writeBoard(checkout, { columns: names.map((name, column) => ({ name, cards: all.filter((_, index) => index % names.length === column) })) });
  describe(checkout, all.keys(), 'first');
  push(checkout, 'start');
  git(folder, 'clone', '--quiet', remote, elsewhere);
  for (let run = 0; run < runs; run += 1) {
    describe(elsewhere, Array.from({ length: CHANGED_ELSEWHERE }, (_, index) => run * CHANGED_ELSEWHERE + index), `elsewhere ${run}`);
    push(elsewhere, `run ${run}`);
    git(checkout, 'fetch', '--quiet', 'origin');
    const published = peekBoard(checkout);
    describe(checkout, [cards - 1], `here ${run}`);
    // A card file is read again until it is two seconds old (board-files.ts).
    await delay(2100);
    const target = git(checkout, 'rev-parse', 'origin/main');
    const { answer, longest, longestWork, took } = await longestHold(() => updateCheckout(checkout, 'main', target, [], published));
    if (answer !== 'fast-forward') throw new Error(`not brought up to date: ${JSON.stringify(answer)}`);
    console.log(JSON.stringify({ run, cards, longestHoldMs: Math.round(longest), longestWorkMs: Math.round(longestWork), tookMs: Math.round(took), load: Math.round(loadavg()[0]) }));
    git(checkout, 'checkout', '--quiet', '--', '.');
  }
} finally {
  rmSync(folder, { recursive: true, force: true });
  await server.close();
}
