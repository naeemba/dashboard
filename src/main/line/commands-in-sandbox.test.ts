import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { buildVersionDefine } from '../../../vite.build-version';
import { GUIDE_READER_VARIABLE } from '../agents/instructions/guide-reader';
import { markCommonJs } from '../app/replace-file';
import { useGitTestEnvironment } from '../board/create-task-git-fixture';
import { BROWSER_REQUEST } from '../browser/browser-cli';
import type { FrictionDraft } from '../../shared/friction/friction-entry';
import { describeInSandbox, makeWorld, newWorld, ran, write, type World } from '../sandbox/sandbox-fixture';
import { FIRST_SWITCHES, type SandboxRequest, type SandboxSwitches } from '../sandbox/sandbox-request';
import { bundleForNode } from '../testing/bundle-for-node';
import { answered, type SessionRequest } from '../workers/session-cli';
import { agentDoor } from './agent-door';
import { agentLine, type AgentLine } from './agent-line';
import { APP_IS_CLOSED } from './ask-on-line';
import { LINE_VARIABLE } from './line-words';

useGitTestEnvironment();
const version = JSON.parse(buildVersionDefine.__BUILD_VERSION__) as string;
vi.stubGlobal('__BUILD_VERSION__', version);

// As the app keeps them: in its own folder, which the sandbox hides.
let commands = '';
beforeAll(async () => {
  commands = path.join(newWorld(), 'app', 'commands');
  await bundleForNode(['vite.dashboard-cli.config.ts'], commands);
  markCommonJs(commands);
  write(path.join(commands, '../secret'), 'the records');
}, 60_000);

const lines: AgentLine[] = [];
afterAll(() => { for (const line of lines) line.close(); });

const DASHBOARD = 'node "$DASHBOARD_COMMAND"';

// The app's end, with doors that say what they were asked, for one session in the pane 2:3.
async function appFor(world: World, role: 'main' | 'worker', switches: Partial<SandboxSwitches> = {}) {
  const browserFiles = path.join(world.base, 'app/browser-files');
  const asked: SessionRequest[] = [];
  const feedback: FrictionDraft[] = [];
  const folder = role === 'main' ? world.project : world.worktree;
  const answer = async (request: SessionRequest) => {
    asked.push(request);
    const [word, , json] = request.args;
    const { verb, out } = (word === BROWSER_REQUEST ? JSON.parse(json) : {}) as { verb?: string; out?: string | null };
    if (verb === 'eval' && out) {
      writeFileSync(out, 'the answer');
      return answered(`tab 1's script answered 10 characters: ${out}`);
    }
    if (verb !== 'screenshot') return answered(`the app heard ${request.args.join(' ')}`);
    mkdirSync(browserFiles, { recursive: true });
    writeFileSync(path.join(browserFiles, 'tab-1.png'), 'the picture');
    return answered(path.join(browserFiles, 'tab-1.png'));
  };
  const door = agentDoor({
    session: () => ({ role, folder, level: 'go-ahead', switches: { ...FIRST_SWITCHES, ...switches } }),
    placeOf: () => ({ pane: '2:3', place: 3, project: world.project }),
    sessionNamed: () => 's1', hearsOf: () => ({ asker: { session: 's1', place: 3 }, project: world.project }), askedFor: () => undefined,
    cardOf: () => ({ id: 'c1f2', project: world.project }), tabOf: () => undefined, realPath: (asking) => asking,
    browserFiles, recordFeedback: (draft) => { feedback.push(draft); return true; }, answer,
  });
  let kept: unknown;
  const line = agentLine({ kept: { read: () => kept, write: (value) => { kept = value; } }, version, holds: () => true, failed: (error) => { throw error; }, answer: door });
  lines.push(line);
  const end = await line.for('s1');
  if (end === null) throw new Error('the line did not open');
  const base = world.request(role, switches);
  const own = Object.fromEntries(Object.entries(base.environment).filter(([name]) => !name.startsWith('DASHBOARD_')));
  const request: SandboxRequest = {
    ...base, appFolders: [...base.appFolders, path.dirname(commands)], commands, appAddress: end.address,
    environment: { ...own, DASHBOARD_COMMAND: path.join(commands, 'dashboard-cli-entry.js'), [LINE_VARIABLE]: end.words, [GUIDE_READER_VARIABLE]: role },
  };
  return { asked, feedback, line, request, run: (script: string) => ran(world, request, script) };
}

describeInSandbox('the commands of an agent in the sandbox', () => {
  it('ask the running app, as the guides tell main to', async () => {
    const world = makeWorld();
    const { run, feedback } = await appFor(world, 'main');
    const { output } = await run(`
      ${DASHBOARD} pane start --worktree "Fix it"
      ${DASHBOARD} pane start "Look it up"
      ${DASHBOARD} pane list
      ${DASHBOARD} pane report 2:4
      ${DASHBOARD} pane send 2:4 "And this"
      ${DASHBOARD} pane finish 2:4
      ${DASHBOARD} pane queue
      ${DASHBOARD} job run -- 'pnpm test'
      ${DASHBOARD} job list
      ${DASHBOARD} job cancel j1
      ${DASHBOARD} message send main-api "Hello"
      ${DASHBOARD} feedback "It was not clear"
      ${DASHBOARD} pane start --screen "Get out"; echo "out $?"`);
    const heard = output.split('\n').filter((line) => line.startsWith('the app heard')).map((line) => line.slice('the app heard '.length));
    expect(heard).toEqual([
      'start --agent --worktree Fix it', 'start --agent Look it up', 'list', 'report 2:4', 'send 2:4 And this', 'finish 2:4', 'queue',
      `job-request 2:3 ${world.project} ${JSON.stringify({ verb: 'run', command: 'pnpm test', wait: false, folder: world.project, environment: {}, session: 's1' })}`,
      `job-request 2:3 ${world.project} {"verb":"list"}`, `job-request 2:3 ${world.project} {"verb":"cancel","id":"j1","session":"s1"}`,
      'message-request main-api Hello',
    ]);
    expect(feedback).toMatchObject([{ text: 'It was not clear', pane: '2:3' }]);
    expect(output).toContain('out 1');
  });

  it('work in the project\'s browser, and pass the files both ways', async () => {
    const world = makeWorld();
    const { run, asked } = await appFor(world, 'worker');
    const { output } = await run(`
      ${DASHBOARD} browser open http://localhost:4100 >/dev/null; echo "open $?"
      ${DASHBOARD} browser tabs >/dev/null; echo "tabs $?"
      ${DASHBOARD} browser read 1 --find "price" >/dev/null; echo "read $?"
      ${DASHBOARD} browser snapshot 1 >/dev/null; echo "snapshot $?"
      ${DASHBOARD} browser click 1 e2 >/dev/null; echo "click $?"
      ${DASHBOARD} browser type 1 e2 "a word" >/dev/null; echo "type $?"
      ${DASHBOARD} browser eval 1 --code "1 + 1" >/dev/null; echo "eval $?"
      ${DASHBOARD} browser resize 1 390x844 >/dev/null; echo "resize $?"
      ${DASHBOARD} browser close 1 >/dev/null; echo "close $?"
      echo "my letter" > letter.txt; ${DASHBOARD} browser upload 1 e3 letter.txt >/dev/null; echo "upload $?"
      picture=$(${DASHBOARD} browser screenshot 1); echo "$picture"; cat "$picture"
      ${DASHBOARD} browser eval 1 --code "long" --out answer.txt; cat answer.txt`);
    for (const verb of ['open', 'tabs', 'read', 'snapshot', 'click', 'type', 'eval', 'resize', 'close', 'upload']) expect(output).toContain(`${verb} 0`);
    const { files } = JSON.parse(asked.find(({ args }) => args[2]?.includes('upload'))?.args[2] ?? '{}') as { files: string[] };
    expect(readFileSync(files[0], 'utf8')).toBe('my letter\n');
    expect(output).toContain(`${path.join(world.base, 'cache/dashboard-browser/tab-1.png')}\nthe picture`);
    expect(output).toContain(`10 characters: ${path.join(world.worktree, 'answer.txt')}\nthe answer`);
  });

  it('reach the app on a network of their own, where nothing else on this machine answers', async () => {
    for (const switches of [{ localServers: false }, { internet: ['example.com'], localServers: false }] satisfies Partial<SandboxSwitches>[]) {
      const { run } = await appFor(makeWorld(), 'main', switches);
      const { output } = await run(`${DASHBOARD} pane list; ${DASHBOARD} browser tabs; echo "browser $?"`);
      expect(output).toContain('the app heard list');
      expect(output).toContain('is on the open internet');
      expect(output).toContain('browser 1');
    }
  });

  it('comment as a worker on its own card, and see the kept commands and nothing beside them', async () => {
    const world = makeWorld();
    const { run } = await appFor(world, 'worker');
    const { output } = await run(`
      ${DASHBOARD} board comment c1 "Found it"
      ${DASHBOARD} board comment d4 "Found it"; echo "other $?"
      cat "$(dirname "$DASHBOARD_COMMAND")/../secret"; echo "secret $?"
      echo evil >> "$DASHBOARD_COMMAND"; echo "write $?"`);
    expect(output).toContain(`the app heard board comment ${world.project} c1f2 Found it`);
    for (const refused of ['other 1', 'secret 1']) expect(output).toContain(refused);
    expect(output).not.toMatch(/the records|write 0/);
  });

  it('say that the app is closed, and start none', async () => {
    const { run, line } = await appFor(makeWorld(), 'main');
    line.close();
    expect((await run(`${DASHBOARD} pane list; echo "list $?"`)).output).toMatch(new RegExp(`${APP_IS_CLOSED.slice(0, 40)}[^]*list 1`));
  });
});
