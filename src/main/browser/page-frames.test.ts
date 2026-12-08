import { describe, expect, it } from 'vitest';
import type { PagePorts } from './browser-views';
import { framesOf, scriptPlaceOf, type PageFrame } from './page-frames';

// A page whose sessions answer Page.getFrameTree from `trees` and send the events in `heard` while a
// command goes, by session and method, recording each command and its session.
function fakeFrames(trees: Record<string, unknown>, heard: Record<string, Record<string, unknown>[]>) {
  const sent: string[] = [];
  const pages: PagePorts = {
    async send(_id, method, parameters, session = '') {
      sent.push(`${session || 'page'} ${method} ${JSON.stringify(parameters ?? {})}`);
      return method === 'Page.getFrameTree' ? trees[session] : undefined;
    },
    size: () => ({ width: 1280, height: 800 }),
    logOf: () => undefined,
    loaded: async () => undefined,
    landed: async () => null,
    failure: () => null,
    next: async () => null,
    heard: async (_id, session, method, run) => { await run(); return heard[`${session || 'page'} ${method}`] ?? []; },
  };
  return { pages, sent };
}

const tree = (id: string, url: string, childFrames: unknown[] = []) => ({ frame: { id, url }, childFrames });
const attached = (sessionId: string) => ({ sessionId, targetInfo: { type: 'iframe' } });

describe('framesOf', () => {
  it('names the page itself and then every frame, its own process\'s first, then each attached session\'s, depth first', async () => {
    const { pages, sent } = fakeFrames({
      '': { frameTree: tree('M', 'https://acme.example/', [tree('C', 'https://acme.example/about')]) },
      S1: { frameTree: tree('X', 'https://boards.example/form') },
      S2: { frameTree: tree('Y', 'https://captcha.example/') },
    }, { 'page Target.attachedToTarget': [attached('S1')], 'S1 Target.attachedToTarget': [attached('S2')] });
    expect(await framesOf(pages, 4)).toEqual([
      { name: '', session: '', frameId: 'M', url: 'https://acme.example/', root: true },
      { name: 'f1', session: '', frameId: 'C', url: 'https://acme.example/about', root: false },
      { name: 'f2', session: 'S1', frameId: 'X', url: 'https://boards.example/form', root: true },
      { name: 'f3', session: 'S2', frameId: 'Y', url: 'https://captcha.example/', root: true },
    ]);
    const autoAttach = sent.filter((line) => line.includes('Target.setAutoAttach')).map((line) => line.replace(/,"waitForDebuggerOnStart.*/, ''));
    expect(autoAttach).toEqual([
      'page Target.setAutoAttach {"autoAttach":false', 'page Target.setAutoAttach {"autoAttach":true',
      'S1 Target.setAutoAttach {"autoAttach":true', 'S2 Target.setAutoAttach {"autoAttach":true',
    ]);
  });

  it('leaves out a frame whose session fails while it is walked, never the page or its other frames', async () => {
    const { pages } = fakeFrames({
      '': { frameTree: tree('M', 'https://acme.example/') },
      S2: { frameTree: tree('Y', 'https://captcha.example/') },
    }, { 'page Target.attachedToTarget': [attached('S1'), attached('S2')] });
    const failing = (session: string): PagePorts => ({
      ...pages,
      send: (id, method, parameters, on = '') => (on === session ? Promise.reject(new Error('Session with given id not found.')) : pages.send(id, method, parameters, on)),
    });
    expect(await framesOf(failing('S1'), 4)).toEqual([
      { name: '', session: '', frameId: 'M', url: 'https://acme.example/', root: true },
      { name: 'f1', session: 'S2', frameId: 'Y', url: 'https://captcha.example/', root: true },
    ]);
    await expect(framesOf(failing(''), 4)).rejects.toThrow('Session with given id not found.');
  });

  it('keeps a frame\'s name across looks, a new frame taking the next number', async () => {
    const page = (children: unknown[]) => fakeFrames({ '': { frameTree: tree('M', 'https://acme.example/', children) } }, {}).pages;
    const names = new Map<string, string>();
    await framesOf(page([tree('A', 'https://ads.example/'), tree('G', 'https://boards.example/')]), 4, names);
    const after = await framesOf(page([tree('C', 'https://chat.example/'), tree('G', 'https://boards.example/')]), 4, names);
    expect(after.map(({ name, frameId }) => `${name} ${frameId}`)).toEqual([' M', 'f3 C', 'f2 G']);
  });

  it('reads a page that answers no frame tree as the page alone', async () => {
    const { pages } = fakeFrames({}, {});
    expect(await framesOf(pages, 4)).toEqual([{ name: '', session: '', frameId: null, url: '', root: true }]);
  });
});

describe('scriptPlaceOf', () => {
  const frame = (more: Partial<PageFrame>): PageFrame => ({ name: 'f1', session: '', frameId: 'C', url: '', root: false, ...more });
  const context = (id: number, frameId: string, isDefault: boolean) => ({ context: { id, auxData: { frameId, isDefault } } });

  it('runs in a session\'s top frame with no context, and in a frame under it in that frame\'s own world', async () => {
    const { pages, sent } = fakeFrames({}, { 'S1 Runtime.executionContextCreated': [context(1, 'X', true), context(2, 'C', false), context(3, 'C', true)] });
    expect(await scriptPlaceOf(pages, 4, frame({ session: 'S1', frameId: 'X', root: true }))).toEqual({ session: 'S1' });
    expect(sent).toEqual([]);
    expect(await scriptPlaceOf(pages, 4, frame({ session: 'S1' }))).toEqual({ session: 'S1', contextId: 3 });
    expect(sent).toEqual(['S1 Runtime.enable {}', 'S1 Runtime.disable {}']);
  });

  it('answers null for a frame gone from the page', async () => {
    const { pages } = fakeFrames({}, { 'page Runtime.executionContextCreated': [context(1, 'M', true)] });
    expect(await scriptPlaceOf(pages, 4, frame({}))).toBeNull();
  });
});
