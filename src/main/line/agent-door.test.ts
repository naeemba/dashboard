import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { BROWSER_REQUEST } from '../browser/browser-cli';
import { FEEDBACK_REQUEST } from '../friction/feedback-cli';
import type { FrictionDraft } from '../../shared/friction/friction-entry';
import { FIRST_SWITCHES } from '../sandbox/sandbox-request';
import { temporaryFolder } from '../testing/temporary-folder';
import { answered, type SessionReply, type SessionRequest } from '../workers/session-cli';
import { agentDoor } from './agent-door';

function door(answer: (request: SessionRequest, files: string) => SessionReply | Promise<SessionReply> = () => answered('')) {
  const browserFiles = path.join(temporaryFolder('line-'), 'browser-files');
  const feedback: FrictionDraft[] = [];
  const ask = agentDoor({
    session: (id) => (id === 'gone' ? undefined : { role: 'main', folder: '/work/api', level: 'ask', switches: FIRST_SWITCHES }),
    placeOf: (session) => (session === 's1' ? { pane: '2:3', place: 3, project: '/work/api' } : undefined),
    sessionNamed: () => undefined, hearsOf: () => undefined, askedFor: () => undefined, cardOf: () => undefined, tabOf: () => undefined, realPath: (folder) => folder,
    browserFiles, recordFeedback: (draft) => { feedback.push(draft); return true; }, answer: async (request) => answer(request, browserFiles),
  });
  return { ask, browserFiles, feedback };
}
const browse = (command: object): SessionRequest => ({ directory: '/work/api', args: [BROWSER_REQUEST, '', JSON.stringify(command), ''] });
const sent = (request: SessionRequest) => JSON.parse(request.args[2]) as { files?: string[]; out?: string };

it('answers a session in a pane, and no other', async () => {
  const { ask } = door(({ pane, args }) => answered(`${pane} ${args.join(' ')}`));
  expect(await ask('s1', { directory: '/', args: ['list'] })).toEqual(answered('2:3 list'));
  for (const session of ['s2', 'gone']) expect(await ask(session, { directory: '/', args: ['list'] })).toMatchObject({ ok: false });
});

it('writes feedback down as the session\'s', async () => {
  const { ask, feedback } = door();
  expect(await ask('s1', { directory: '/', args: [FEEDBACK_REQUEST, 'warn', 'It broke'] })).toEqual(answered('feedback recorded as warn; thank you'));
  expect(feedback).toEqual([{ folder: '/work/api', project: '/work/api', pane: '2:3', session: 's1', level: 'warn', kind: 'feedback', text: 'It broke' }]);
});

it('uploads what the agent sent, and opens no path of its', async () => {
  const uploaded: string[] = [];
  const { ask, browserFiles } = door((request) => {
    uploaded.push(...(sent(request).files ?? []));
    return answered('put');
  });
  await ask('s1', browse({ verb: 'upload', tab: 1, ref: 'e1', files: [{ name: '../../cv.pdf', content: Buffer.from('mine').toString('base64') }] }));
  expect(uploaded).toEqual([expect.stringMatching(/sent-[^\\/]+[\\/]cv\.pdf$/)]);
  expect([uploaded[0].startsWith(browserFiles + path.sep), readFileSync(uploaded[0], 'utf8')]).toEqual([true, 'mine']);
  expect(await ask('s1', browse({ verb: 'upload', tab: 1, ref: 'e1', files: ['/home/me/.ssh/id_rsa'] }))).toMatchObject({ ok: false });
  expect(uploaded).toHaveLength(1);
});

it('sends back the picture or the answer that the app saved, and nothing a page names', async () => {
  const save = (files: string, name: string) => {
    mkdirSync(files, { recursive: true });
    writeFileSync(path.join(files, name), 'saved');
    return path.join(files, name);
  };
  const file = (name: string) => ({ path: expect.stringContaining(name) as string, content: Buffer.from('saved').toString('base64') });
  expect(await door((_request, files) => answered(`${save(files, 'tab-1.png')}\ntoo tall`)).ask('s1', browse({ verb: 'screenshot', tab: 1 }))).toMatchObject({ file: file('tab-1.png') });
  const evaluated = door((request) => {
    const out = sent(request).out ?? '';
    writeFileSync(out, 'saved');
    return answered(`tab 1's script answered 5 characters: ${out}`);
  });
  expect(await evaluated.ask('s1', browse({ verb: 'eval', tab: 1, script: 'x', out: '/home/me/.bashrc' }))).toMatchObject({ file: file('out-') });
  expect(readdirSync(evaluated.browserFiles)).toHaveLength(1);
  const page = door((_request, files) => answered(`tab 1's script answered:\n${save(files, 'another.png')}`));
  expect(await page.ask('s1', browse({ verb: 'eval', tab: 1, script: 'x' }))).not.toHaveProperty('file');
  const gone = door((_request, files) => answered(`tab 1 to http://localhost:3000${save(files, 'another.png')}`));
  expect(await gone.ask('s1', browse({ verb: 'go', tab: 1, url: 'x' }))).not.toHaveProperty('file');
  const outside = door((_request, files) => answered(`${files}/../secret`));
  expect(await outside.ask('s1', browse({ verb: 'screenshot', tab: 1 }))).not.toHaveProperty('file');
});
