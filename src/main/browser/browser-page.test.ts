import { existsSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { BrowserState } from '../../shared/browser/browser';
import { temporaryFolder } from '../testing/temporary-folder';
import { browserFileReadRule } from './browser-files';
import { ANSWER_HEAD_CHARACTERS, browserPage, INLINE_ANSWER_CHARACTERS } from './browser-page';
import { DREW_FRAME_SCRIPT } from './page-drawing';
import { PageTimeout, type PagePorts } from './browser-views';
import type { LoadFailure } from './page-loaded';

const NOW = Date.parse('2026-11-20T12:00:00Z');
const inPage = (node: number) => ({ session: '', node });
const browsers = new Map<string, BrowserState>([['/work/api', { tabs: [{ id: 4, url: 'about:blank', title: '', holder: '3:1' }], active: 4 }]]);

// A page answering each protocol method from `answers`, a picture unless told otherwise, and recording
// what it was sent, and through which session past the page's own. A method answered with an Error
// throws it, as the protocol does; one answered with a function answers what it returns for the
// parameters and session. `waited` holds, for each wait on a load, how many methods were sent before
// it. `heard` holds the events a session sends while a command goes, by session and method.
type Answering = (parameters: Record<string, unknown>, session: string) => unknown;
function fakePage(
  answers: Record<string, unknown>, folder = temporaryFolder('browser-page-'), events: Record<string, Record<string, unknown>> = {},
  heard: Record<string, Record<string, unknown>[]> = {},
) {
  const sent: string[] = [];
  const waited: number[] = [];
  const pages: PagePorts = {
    async send(_id, method, parameters, session = '', seconds) {
      // Whether the page drew a frame after a script, asked after every one: yes unless `drew` says,
      // and thrown when `drew` is an Error.
      if (parameters?.expression === DREW_FRAME_SCRIPT) {
        if (answers.drew instanceof Error) throw answers.drew;
        return { result: { value: answers.drew ?? true } };
      }
      sent.push(`${method} ${JSON.stringify(parameters ?? {})}${session === '' ? '' : ` @${session}`}${seconds === undefined ? '' : ` in ${seconds}s`}`);
      const given = { 'Page.captureScreenshot': { data: 'cG5n' }, ...answers }[method];
      const answer = typeof given === 'function' ? (given as Answering)(parameters ?? {}, session) : given;
      if (answer instanceof Error) throw answer;
      return answer;
    },
    size: () => ({ width: 1280, height: 800 }),
    logOf: () => undefined,
    loaded: async () => { waited.push(sent.length); },
    // The last load open or go began: failed when `landed` names how.
    landed: async () => (answers.landed as LoadFailure | undefined) ?? null,
    failure: () => (answers.landed as LoadFailure | undefined) ?? null,
    next: async (_id, method, _ms, session = '') => events[`${session} ${method}`.trim()] ?? null,
    heard: async (_id, session, method, run) => { await run(); return heard[`${session} ${method}`.trim()] ?? []; },
  };
  return { sent, waited, folder, page: browserPage(pages, () => browsers, folder, () => NOW) };
}

describe('read', () => {
  it('says a selector the page threw on with the exception, not the protocol\'s "Uncaught"', async () => {
    const { page } = fakePage({
      'Runtime.evaluate': { exceptionDetails: { text: 'Uncaught', exception: { description: 'SyntaxError: \'##\' is not valid\n    at <anonymous>' } } },
    });
    await expect(page.reads.read('3:1', 4, { maxTokens: null, selector: '##', scroll: false, find: null }))
      .resolves.toEqual({ refused: '## is not a selector the page takes: SyntaxError: \'##\' is not valid' });
  });

  it('falls back to the exception\'s text, and refuses a selector that matched nothing', async () => {
    const thrown = fakePage({ 'Runtime.evaluate': { exceptionDetails: { text: 'Uncaught' } } });
    await expect(thrown.page.reads.read('3:1', 4, { maxTokens: null, selector: null, scroll: false, find: null }))
      .resolves.toEqual({ refused: 'tab 4\'s page could not be read: Uncaught' });
    const empty = fakePage({ 'Runtime.evaluate': { result: { value: { tree: null } } } });
    await expect(empty.page.reads.read('3:1', 4, { maxTokens: null, selector: 'main', scroll: false, find: null }))
      .resolves.toEqual({ refused: 'nothing in tab 4 matches main' });
  });

  it('scrolls the page first only when asked', async () => {
    const scrolls = async (scroll: boolean) => {
      const { page, sent } = fakePage({ 'Runtime.evaluate': { result: { value: { tree: null } } } });
      await page.reads.read('3:1', 4, { maxTokens: null, selector: 'main', scroll, find: null });
      return sent.filter((line) => line.includes('scrollTop')).length;
    };
    expect(await scrolls(false)).toBe(0);
    expect(await scrolls(true)).toBe(1);
  });

  it('prints only the blocks --find matches, and refuses a pattern that is no regular expression', async () => {
    const tree = ['main', [['h2', ['Pay']], ['p', ['Salary: 90k']], ['h2', ['Team']], ['p', ['Five people']]]];
    const { page } = fakePage({ 'Runtime.evaluate': { result: { value: { title: 'Job', url: 'https://example.com/job', tree, screens: 1 } } } });
    const answer = await page.reads.read('3:1', 4, { maxTokens: null, selector: null, scroll: false, find: 'salary' });
    expect(answer).toMatch(/^tab 4: 1 match for salary, ~\d+ tokens; the rest of the page's ~\d+ left out\n/);
    expect(answer).toContain('## Pay\nSalary: 90k');
    expect(answer).not.toContain('Five people');
    await expect(page.reads.read('3:1', 4, { maxTokens: null, selector: null, scroll: false, find: '/(/' }))
      .resolves.toMatchObject({ refused: expect.stringMatching(/^--find \/\(\/ is not a regular expression: /) });
  });

  it('reads only a tab the pane holds', async () => {
    const { page, sent } = fakePage({});
    await expect(page.reads.read('3:2', 4, { maxTokens: null, selector: null, scroll: false, find: null })).resolves.toEqual({ refused: 'tab 4 is held by pane 3:1' });
    expect(sent).toEqual([]);
  });
});

// A new read of the page waits for a load on its way too (page-loaded.ts says why), or is named here.
describe('arrived', () => {
  it('refuses the load open or go began when it failed, and reads the page only when asked', async () => {
    const failed = fakePage({ landed: { url: 'http://localhost:20100/', reason: 'connection refused' } });
    await expect(failed.page.reads.arrived('3:1', 4, null)).resolves.toEqual({ refused: 'tab 4 failed to load http://localhost:20100/: connection refused' });
    const loaded = fakePage({ 'Runtime.evaluate': { exceptionDetails: { text: 'Uncaught' } } });
    await expect(loaded.page.reads.arrived('3:1', 4, null)).resolves.toBe('');
    expect(loaded.sent).toEqual([]);
    await expect(loaded.page.reads.arrived('3:1', 4, { maxTokens: null, selector: null, scroll: false, find: null }))
      .resolves.toEqual({ refused: 'tab 4\'s page could not be read: Uncaught' });
  });
});

describe('every read of the page', () => {
  const NOT_THE_PAGE = ['tabs', 'console', 'network'];
  const ask: Record<string, (page: ReturnType<typeof fakePage>['page']) => Promise<unknown>> = {
    read: (page) => page.reads.read('3:1', 4, { maxTokens: null, selector: null, scroll: false, find: null }),
    arrived: (page) => page.reads.arrived('3:1', 4, { maxTokens: null, selector: null, scroll: false, find: null }),
    screenshot: (page) => page.reads.screenshot('3:1', 4, { full: true, element: null }),
    snapshot: (page) => page.reads.snapshot('3:1', 4, undefined),
  };

  it('waits for a load on its way before it sends the page anything', async () => {
    const { page } = fakePage({});
    expect(Object.keys(page.reads).filter((name) => !NOT_THE_PAGE.includes(name)).sort()).toEqual(Object.keys(ask).sort());
    for (const read of Object.values(ask)) {
      const fake = fakePage({ 'Runtime.evaluate': { result: { value: { tree: null } } } });
      await read(fake.page).catch(() => undefined);
      expect(fake.waited).toEqual([0]);
    }
  });
});

describe('screenshot', () => {
  it('cuts a full page wider than any screen at 4000, and draws the viewport when the page has no size', async () => {
    const wide = fakePage({ 'Page.getLayoutMetrics': { cssContentSize: { width: 9000, height: 500 } }, 'Page.captureScreenshot': { data: 'cG5n' } });
    await wide.page.reads.screenshot('3:1', 4, { full: true, element: null });
    expect(wide.sent).toContain('Page.captureScreenshot {"format":"png","captureBeyondViewport":true,"clip":{"x":0,"y":0,"width":4000,"height":500,"scale":1}}');
    const flat = fakePage({ 'Page.getLayoutMetrics': { cssContentSize: { width: 0, height: 0 } } });
    await flat.page.reads.screenshot('3:1', 4, { full: true, element: null });
    expect(flat.sent).toEqual(['Page.getLayoutMetrics {}', 'Page.captureScreenshot {"format":"png"}']);
  });

  it('saves a full page too tall to read once shrunk, and says so under the path', async () => {
    const tall = fakePage({ 'Page.getLayoutMetrics': { cssContentSize: { width: 1280, height: 20_000 } }, 'Page.captureScreenshot': { data: 'cG5n' } });
    const answer = await tall.page.reads.screenshot('3:1', 4, { full: true, element: null });
    expect(String(answer).split('\n')).toEqual([expect.stringMatching(/\.png$/), expect.stringContaining('page is 20000px tall')]);
    const short = fakePage({ 'Page.getLayoutMetrics': { cssContentSize: { width: 1280, height: 2000 } }, 'Page.captureScreenshot': { data: 'cG5n' } });
    expect(String(await short.page.reads.screenshot('3:1', 4, { full: true, element: null }))).not.toContain('\n');
  });

  it('refuses an element with no height, and a picture with nothing in it', async () => {
    const flat = fakePage({ 'Runtime.evaluate': { result: { value: { x: 1.4, y: 2, width: 30, height: 0 } } } });
    await expect(flat.page.reads.screenshot('3:1', 4, { full: false, element: 'hr' })).resolves.toEqual({ refused: 'hr in tab 4 has no size on screen' });
    const blank = fakePage({ 'Page.captureScreenshot': { data: '' } });
    await expect(blank.page.reads.screenshot('3:1', 4, { full: false, element: null })).resolves.toEqual({ refused: 'tab 4 drew nothing to take a picture of' });
  });

  it('saves the picture in the folder, and clears out those older than a day', async () => {
    const { page, folder } = fakePage({});
    const old = path.join(folder, 'tab-1-old.png');
    writeFileSync(old, 'png');
    utimesSync(old, (NOW - 25 * 3600_000) / 1000, (NOW - 25 * 3600_000) / 1000);
    const recent = path.join(folder, 'tab-1-recent.png');
    writeFileSync(recent, 'png');
    utimesSync(recent, (NOW - 3600_000) / 1000, (NOW - 3600_000) / 1000);
    const file = await page.reads.screenshot('3:1', 4, { full: false, element: null });
    expect(existsSync(old)).toBe(false);
    expect(readdirSync(folder).sort()).toEqual([path.basename(String(file)), 'tab-1-recent.png'].sort());
  });
});

describe('type', () => {
  it('puts the caret at the end of the field before typing into it', async () => {
    const { page, sent } = fakePage({ 'DOM.resolveNode': { object: { objectId: 'field-1' } } });
    await page.ports.act(4, { kind: 'type', node: inPage(7), text: ' red' });
    expect(sent.map((line) => line.split(' ')[0])).toEqual(['DOM.focus', 'DOM.resolveNode', 'Runtime.callFunctionOn', 'Input.insertText']);
  });

  it('types at the page\'s own caret when no node is named', async () => {
    const { page, sent } = fakePage({});
    await page.ports.act(4, { kind: 'type', node: null, text: 'Expenses:' });
    expect(sent.map((line) => line.split(' ')[0])).toEqual(['Input.insertText']);
  });

  it('names what has focus when it takes text, and nothing when it does not', async () => {
    await expect(fakePage({ 'Runtime.evaluate': { result: { value: 'textarea "Query"' } } }).page.ports.focusedField(4)).resolves.toBe('textarea "Query"');
    await expect(fakePage({ 'Runtime.evaluate': { result: { value: null } } }).page.ports.focusedField(4)).resolves.toBeNull();
  });

  it('fails, rather than refusing or typing, when what has focus cannot be read', async () => {
    await expect(fakePage({ 'Runtime.evaluate': { exceptionDetails: { text: 'Uncaught' } } }).page.ports.focusedField(4))
      .rejects.toThrow('what has focus in tab 4 could not be read: Uncaught');
  });

  it('says a node the page hid since the snapshot is stale, not the protocol\'s "not focusable"', async () => {
    const { page, sent } = fakePage({ 'DOM.focus': new Error('Element is not focusable') });
    await expect(page.ports.act(4, { kind: 'type', node: inPage(7), text: 'red' }))
      .rejects.toThrow('the element is not on the page as the last snapshot saw it (Element is not focusable); take a new snapshot');
    expect(sent.map((line) => line.split(' ')[0])).toEqual(['DOM.focus']);
  });

  it('says a closed tab as itself, not as a stale ref', async () => {
    const { page } = fakePage({ 'DOM.focus': new Error('tab 4 is closed') });
    await expect(page.ports.act(4, { kind: 'type', node: inPage(7), text: 'red' })).rejects.toThrow(/^tab 4 is closed$/);
  });
});

describe('click', () => {
  it('says a node the page hid since the snapshot is stale when scrolling to it fails', async () => {
    const { page, sent } = fakePage({ 'DOM.scrollIntoViewIfNeeded': new Error('Node does not have a layout object') });
    await expect(page.ports.act(4, { kind: 'click', node: inPage(7) }))
      .rejects.toThrow('the element is not on the page as the last snapshot saw it (Node does not have a layout object); take a new snapshot');
    expect(sent.map((line) => line.split(' ')[0])).toEqual(['DOM.scrollIntoViewIfNeeded']);
  });

  it.each(['Element is not focusable', 'Could not compute box model.', 'Node does not have a layout object', 'No node with given id found', 'Node is detached from document', 'Could not find node with given id',
    'Session with given id not found.', 'No session with given id'])(
    'says the protocol\'s "%s" as a stale ref', async (message) => {
      const { page } = fakePage({ 'DOM.scrollIntoViewIfNeeded': new Error(message) });
      await expect(page.ports.act(4, { kind: 'click', node: inPage(7) })).rejects.toThrow(/take a new snapshot$/);
    });
});

describe('upload', () => {
  it('sets the files on the node, and says a node gone since the snapshot is stale', async () => {
    const { page, sent } = fakePage({});
    await page.ports.act(4, { kind: 'upload', node: inPage(7), files: ['/home/me/cv.pdf'] });
    expect(sent).toEqual(['DOM.setFileInputFiles {"files":["/home/me/cv.pdf"],"backendNodeId":7}']);
    const gone = fakePage({ 'DOM.setFileInputFiles': new Error('No node with given id found') });
    await expect(gone.page.ports.act(4, { kind: 'upload', node: inPage(7), files: ['/cv.pdf'] })).rejects.toThrow(/take a new snapshot$/);
  });

  it('snapshots a file input the page hides, by its name, and one in a shadow root or a frame', async () => {
    const { page, sent } = fakePage({
      'Accessibility.getFullAXTree': { nodes: [] },
      'DOM.getDocument': { root: { nodeName: '#document', children: [
        { nodeName: 'INPUT', backendNodeId: 7, attributes: ['type', 'file', 'style', 'display: none', 'name', 'resume'] },
        { nodeName: 'DIV', backendNodeId: 8, shadowRoots: [{ nodeName: '#document-fragment', children: [{ nodeName: 'INPUT', backendNodeId: 9, attributes: ['type', 'file', 'id', 'cover'] }] }] },
        { nodeName: 'IFRAME', backendNodeId: 10, contentDocument: { nodeName: '#document', children: [{ nodeName: 'INPUT', backendNodeId: 11, attributes: ['type', 'file'] }] } },
        { nodeName: 'INPUT', backendNodeId: 12, attributes: ['type', 'text', 'name', 'city'] },
      ] } },
    });
    await expect(page.reads.snapshot('3:1', 4, undefined)).resolves.toBe('tab 4: 3 elements\nfile inputs the page hides:\ne1 file "resume"\ne2 file "cover"\ne3 file ""');
    expect([...page.ports.refsOf(4)]).toEqual([['e1', inPage(7)], ['e2', inPage(9)], ['e3', inPage(11)]]);
    expect(sent.at(-1)).toBe('DOM.disable {}');
  });

  it('turns the DOM domain off again when getting the document fails', async () => {
    const { page, sent } = fakePage({ 'Accessibility.getFullAXTree': { nodes: [] }, 'DOM.getDocument': new Error('Target closed') });
    await expect(page.reads.snapshot('3:1', 4, undefined)).rejects.toThrow('Target closed');
    expect(sent.at(-1)).toBe('DOM.disable {}');
  });

  it('keys a radio by its form and name, so a picked one answers only its own question', async () => {
    const required = [{ name: 'required', value: { value: true } }];
    const radio = (nodeId: string, name: string, checked = false) =>
      ({ nodeId, role: { value: 'radio' }, name: { value: name }, backendDOMNodeId: Number(nodeId), properties: [...required, ...(checked ? [{ name: 'checked', value: { value: true } }] : [])] });
    const input = (backendNodeId: number, name: string) => ({ nodeName: 'INPUT', backendNodeId, attributes: ['type', 'radio', 'name', name] });
    const { page } = fakePage({
      'Accessibility.getFullAXTree': { nodes: [
        { nodeId: '1', role: { value: 'generic' }, childIds: ['2', '3', '4', '5', '6'] },
        radio('2', 'Yes', true), radio('3', 'No'), radio('4', 'Yes'), radio('5', 'No'), radio('6', 'Maybe'),
      ] },
      'DOM.getDocument': { root: { nodeName: '#document', children: [
        { nodeName: 'FORM', backendNodeId: 20, children: [input(2, 'q1'), input(3, 'q1'), input(4, 'q2'), input(5, 'q2')] },
        { nodeName: 'FORM', backendNodeId: 21, children: [input(6, 'q1')] },
      ] } },
    });
    await expect(page.reads.snapshot('3:1', 4, undefined)).resolves.toMatch(/\nrequired fields still empty: e3 "Yes", e5 "Maybe"$/);
  });

  it('keys a nameless radio as a group of its own, and a radio in a shadow root apart from the document\'s', async () => {
    const required = [{ name: 'required', value: { value: true } }];
    const radio = (nodeId: string, name: string, checked = false) =>
      ({ nodeId, role: { value: 'radio' }, name: { value: name }, backendDOMNodeId: Number(nodeId), properties: [...required, ...(checked ? [{ name: 'checked', value: { value: true } }] : [])] });
    const { page } = fakePage({
      'Accessibility.getFullAXTree': { nodes: [
        { nodeId: '1', role: { value: 'generic' }, childIds: ['2', '3', '4', '5'] },
        radio('2', 'I agree', true), radio('3', 'I consent'), radio('4', 'Light', true), radio('5', 'Shadow'),
      ] },
      'DOM.getDocument': { root: { nodeName: '#document', children: [
        { nodeName: 'INPUT', backendNodeId: 2, attributes: ['type', 'radio'] },
        { nodeName: 'INPUT', backendNodeId: 3, attributes: ['type', 'radio'] },
        { nodeName: 'INPUT', backendNodeId: 4, attributes: ['type', 'radio', 'name', 'q1'] },
        { nodeName: 'DIV', backendNodeId: 8, shadowRoots: [{ nodeName: '#document-fragment', backendNodeId: 9, children: [
          { nodeName: 'INPUT', backendNodeId: 5, attributes: ['type', 'radio', 'name', 'q1'] },
        ] }] },
      ] } },
    });
    await expect(page.reads.snapshot('3:1', 4, undefined)).resolves.toMatch(/\nrequired fields still empty: e2 "I consent", e4 "Shadow"$/);
  });

  it('clicks a button and answers with the file input whose chooser it opened, catching the chooser only meanwhile', async () => {
    const { page, sent } = fakePage(
      { 'DOM.getBoxModel': { model: { content: [0, 0, 10, 0, 10, 10, 0, 10] } } },
      temporaryFolder('browser-page-'),
      { 'Page.fileChooserOpened': { backendNodeId: 21, mode: 'selectMultiple' } },
    );
    await expect(page.ports.chooserOf(4, inPage(7))).resolves.toEqual({ node: inPage(21), multiple: true });
    expect(sent[1]).toBe('Page.setInterceptFileChooserDialog {"enabled":true}');
    expect(sent.at(-1)).toBe('Page.setInterceptFileChooserDialog {"enabled":false}');
    expect(sent.some((line) => line.startsWith('Input.dispatchMouseEvent {"type":"mousePressed"'))).toBe(true);
    const none = fakePage({ 'DOM.getBoxModel': { model: { content: [0, 0, 10, 0, 10, 10, 0, 10] } } });
    await expect(none.page.ports.chooserOf(4, inPage(7))).resolves.toBeNull();
    const gone = fakePage({ 'DOM.scrollIntoViewIfNeeded': new Error('No node with given id found') });
    await expect(gone.page.ports.chooserOf(4, inPage(7))).rejects.toThrow(/take a new snapshot$/);
    expect(gone.sent.at(-1)).toBe('Page.setInterceptFileChooserDialog {"enabled":false}');
  });

  it.each([
    ['a file input', { nodeName: 'INPUT', attributes: ['id', 'cv', 'TYPE', 'File'] }, { multiple: false }],
    ['one that takes many', { nodeName: 'INPUT', attributes: ['type', 'file', 'multiple', ''] }, { multiple: true }],
    ['a text input', { nodeName: 'INPUT', attributes: ['type', 'text'] }, null],
    ['a type the browser reads as text', { nodeName: 'INPUT', attributes: ['type', ' file '] }, null],
    ['an input with no type', { nodeName: 'INPUT', attributes: ['name', 'file'] }, null],
    ['a button', { nodeName: 'BUTTON', attributes: ['type', 'file'] }, null],
  ])('reads %s', async (_name, node, expected) => {
    const { page } = fakePage({ 'DOM.describeNode': { node } });
    await expect(page.ports.fileInputOf(4, inPage(7))).resolves.toEqual(expected);
  });

  it.each([
    ['a node the page says submits', { 'DOM.resolveNode': { object: { objectId: 'o1' } }, 'Runtime.callFunctionOn': { result: { value: true } } }, true],
    ['one it says does not', { 'DOM.resolveNode': { object: { objectId: 'o1' } }, 'Runtime.callFunctionOn': { result: { value: false } } }, false],
    ['one with no object on the page', { 'DOM.resolveNode': {} }, false],
  ])('reads whether %s submits its form', async (_name, answers, expected) => {
    const { page, sent } = fakePage(answers);
    await expect(page.ports.submitsForm(4, inPage(7))).resolves.toBe(expected);
    expect(sent.filter((line) => line.startsWith('Runtime.callFunctionOn')).every((line) => line.includes('"returnByValue":true'))).toBe(true);
  });
});

describe('emulate', () => {
  it('lays a page back out at its view\'s own size before clearing, so a hidden tab is not left a phone\'s width', async () => {
    const { page, sent } = fakePage({});
    await page.ports.emulate(4, { width: 390, height: 844 });
    sent.length = 0;
    await page.ports.emulate(4, null);
    expect(sent).toEqual([
      'Emulation.setDeviceMetricsOverride {"width":1280,"height":800,"deviceScaleFactor":0,"mobile":false}',
      'Emulation.clearDeviceMetricsOverride {}',
    ]);
  });

  it('leaves a tab nobody sized alone, and clears a size once', async () => {
    const { page, sent } = fakePage({});
    await page.ports.emulate(4, null);
    expect(sent).toEqual([]);
    await page.ports.emulate(4, { width: 390, height: 844 });
    await page.ports.emulate(4, null);
    sent.length = 0;
    await page.ports.emulate(4, null);
    expect(sent).toEqual([]);
  });

  it('clears a size whose resize failed, since a timed-out resize still lands', async () => {
    const answers: Record<string, unknown> = { 'Emulation.setDeviceMetricsOverride': new Error('timed out') };
    const { page, sent } = fakePage(answers);
    await expect(page.ports.emulate(4, { width: 390, height: 844 })).rejects.toThrow('timed out');
    delete answers['Emulation.setDeviceMetricsOverride'];
    sent.length = 0;
    await page.ports.emulate(4, null);
    expect(sent.at(-1)).toBe('Emulation.clearDeviceMetricsOverride {}');
  });

  it('lays a page out at the size asked for, and leaves it there', async () => {
    const { page, sent } = fakePage({});
    await page.ports.emulate(4, { width: 390, height: 844 });
    expect(sent).toEqual(['Emulation.setDeviceMetricsOverride {"width":390,"height":844,"deviceScaleFactor":0,"mobile":false}']);
  });
});

describe('frames', () => {
  // A page with a frame of its own process (C) and one from another site in session S1, whose node
  // ids are the same numbers as the page's: a picked radio in the page and an unpicked one in S1,
  // both keyed "q1" in their documents, and a file input in each frame.
  const required = [{ name: 'required', value: { value: true } }];
  const radio = (id: number, checked: boolean) => ({ nodeId: String(id), role: { value: 'radio' }, name: { value: 'Yes' }, backendDOMNodeId: id,
    properties: [...required, ...(checked ? [{ name: 'checked', value: { value: true } }] : [])] });
  const input = (backendNodeId: number, ...attributes: string[]) => ({ nodeName: 'INPUT', backendNodeId, attributes });
  const framedAnswers = {
    'DOM.getBoxModel': { model: { content: [0, 0, 10, 0, 10, 10, 0, 10] } },
    'Page.getFrameTree': (_parameters: Record<string, unknown>, session: string) => (session === ''
      ? { frameTree: { frame: { id: 'M', url: 'https://acme.example/' }, childFrames: [{ frame: { id: 'C', url: 'https://acme.example/apply' } }] } }
      : { frameTree: { frame: { id: 'X', url: 'https://boards.example/form' } } }),
    'Accessibility.getFullAXTree': (parameters: Record<string, unknown>, session: string) =>
      ({ nodes: session === 'S1' ? [radio(2, false)] : parameters.frameId === 'C' ? [] : [radio(2, true)] }),
    'DOM.getDocument': (_parameters: Record<string, unknown>, session: string) => ({ root: { nodeName: '#document', children: session === 'S1'
      ? [input(2, 'type', 'radio', 'name', 'q1'), input(9, 'type', 'file', 'name', 'resume')]
      : [input(2, 'type', 'radio', 'name', 'q1'), { nodeName: 'IFRAME', backendNodeId: 5, frameId: 'C', contentDocument: { nodeName: '#document', backendNodeId: 6, children: [input(8, 'type', 'file', 'name', 'cover')] } }] } }),
  };
  const attached = { 'Target.attachedToTarget': [{ sessionId: 'S1', targetInfo: { type: 'iframe' } }] };
  const framed = () => fakePage(framedAnswers, temporaryFolder('browser-page-'), { 'S1 Page.fileChooserOpened': { backendNodeId: 21, mode: 'selectSingle' } }, attached);

  it('snapshots each frame in its own session, its file inputs under it and its radios apart from the page\'s', async () => {
    const { page } = framed();
    await expect(page.reads.snapshot('3:1', 4, undefined)).resolves.toBe([
      'tab 4: 4 elements',
      'frames: f1 "https://acme.example/apply", f2 "https://boards.example/form"',
      'e1 radio "Yes" required checked',
      'in frame f1:',
      'file inputs the page hides:',
      'e2 file "cover"',
      'in frame f2:',
      'e3 radio "Yes" required',
      'file inputs the page hides:',
      'e4 file "resume"',
      'required fields still empty: e3 "Yes"',
    ].join('\n'));
    expect([...page.ports.refsOf(4)]).toEqual([['e1', inPage(2)], ['e2', inPage(8)], ['e3', { session: 'S1', node: 2 }], ['e4', { session: 'S1', node: 9 }]]);
  });

  it('clicks, types and answers a file chooser through the frame\'s own session', async () => {
    const { page, sent } = framed();
    const node = { session: 'S1', node: 3 };
    await page.ports.act(4, { kind: 'type', node, text: 'Ada' });
    await expect(page.ports.chooserOf(4, node)).resolves.toEqual({ node: { session: 'S1', node: 21 }, multiple: false });
    expect(sent.filter((line) => !line.endsWith(' @S1'))).toEqual([]);
  });

  it('runs a script in a frame the last snapshot named, and refuses one it did not', async () => {
    const { page, sent } = framed();
    const where = { waitFor: null, until: null, timeout: null, out: null };
    await expect(page.ports.runScript(4, 'document.title', { ...where, frame: 'f2' })).resolves.toEqual({ refused: 'tab 4\'s last snapshot has no frame f2; take one with `browser snapshot 4`' });
    await page.reads.snapshot('3:1', 4, undefined);
    sent.length = 0;
    await page.ports.runScript(4, 'document.title', { ...where, frame: 'f2' });
    expect(sent[0]).toBe('Runtime.evaluate {"expression":"{\\ndocument.title\\n}","awaitPromise":true,"replMode":true,"objectGroup":"browser-eval"} @S1 in 15s');
    await expect(page.ports.runScript(4, 'document.title', { ...where, frame: 'f1' })).resolves.toEqual({ refused: 'frame f1 has left tab 4\'s page; take a new snapshot' });
  });

  it('says a frame from another site whose session went since the snapshot has left', async () => {
    const { page } = fakePage({ ...framedAnswers, 'Runtime.evaluate': new Error('Session with given id not found.') }, undefined, {}, attached);
    await page.reads.snapshot('3:1', 4, undefined);
    await expect(page.ports.runScript(4, 'document.title', { waitFor: null, until: null, timeout: null, out: null, frame: 'f2' }))
      .resolves.toEqual({ refused: 'frame f2 has left tab 4\'s page; take a new snapshot' });
  });

  it('keeps refs and frames on the sessions a refused region snapshot attached afresh', async () => {
    const reattached = { 'Target.attachedToTarget': [{ sessionId: 'S1', targetInfo: { type: 'iframe' } }] };
    const { page, sent } = fakePage({ ...framedAnswers, 'Runtime.evaluate': { result: { type: 'object', subtype: 'null', value: null } } }, undefined, {}, reattached);
    await page.reads.snapshot('3:1', 4, undefined);
    reattached['Target.attachedToTarget'][0].sessionId = 'S2';
    await expect(page.reads.snapshot('3:1', 4, { selector: 'form', near: null })).resolves.toEqual({ refused: 'nothing in tab 4 matches form' });
    expect(page.ports.refsOf(4).get('e3')).toEqual({ session: 'S2', node: 2 });
    sent.length = 0;
    await page.ports.runScript(4, 'document.title', { waitFor: null, until: null, timeout: null, out: null, frame: 'f2' });
    expect(sent[0]).toMatch(/ @S2 in 15s$/);
  });

  it('snapshots the page when a frame from another site fails to answer, and still fails when the page does', async () => {
    const failing = (session: string) => fakePage({
      ...framedAnswers,
      'Accessibility.getFullAXTree': (parameters: Record<string, unknown>, from: string) =>
        (from === session ? new Error('Session with given id not found.') : framedAnswers['Accessibility.getFullAXTree'](parameters, from)),
    }, undefined, {}, attached);
    const lines = String(await failing('S1').page.reads.snapshot('3:1', 4, undefined)).split('\n');
    expect(lines.filter((line) => line.startsWith('e'))).toEqual(['e1 radio "Yes" required checked', 'e2 file "cover"', 'e3 file "resume"']);
    await expect(failing('').page.reads.snapshot('3:1', 4, undefined)).rejects.toThrow('Session with given id not found.');
  });
});

describe('runScript', () => {
  const NO_WAIT = { waitFor: null, until: null, timeout: null, out: null, frame: null };

  it('awaits a promise or thenable the script answers, read by value, and lets the reference go', async () => {
    const { page, sent } = fakePage({
      'Runtime.evaluate': { result: { type: 'object', subtype: 'promise', objectId: 'promise-1' } },
      'Runtime.callFunctionOn': { result: { value: 'x' } },
    });
    await expect(page.ports.runScript(4, '(async () => "x")()', { ...NO_WAIT, timeout: 90 })).resolves.toBe('tab 4\'s script answered:\nx');
    expect(sent[0]).toMatch(/ in 90s$/);
    const short = fakePage({ 'Runtime.evaluate': { result: { value: true } } });
    await short.page.ports.runScript(4, 'scroll()', { ...NO_WAIT, waitFor: '.row', timeout: 5 });
    expect(short.sent.map((line) => / in (\d+)s$/.exec(line)?.[1])).toEqual([undefined, '15']);
    expect(sent.slice(1)).toEqual([
      'Runtime.callFunctionOn {"objectId":"promise-1","functionDeclaration":"async function () { return await this; }","awaitPromise":true,"returnByValue":true} in 90s',
      'Runtime.releaseObjectGroup {"objectGroup":"browser-eval"}',
    ]);
  });

  it('waits on --until in looks of ten seconds at most, and says one that threw or never came true', async () => {
    const never = fakePage({ 'Runtime.evaluate': { result: { value: false } } });
    await expect(never.page.ports.runScript(4, '1', { ...NO_WAIT, until: 'window.ready', timeout: 25 }))
      .resolves.toEqual({ refused: 'window.ready was not true in tab 4 in 25 seconds; tab 4 shows about:blank' });
    expect(never.sent.map((each) => /, (\d+)\)"/.exec(each)?.[1])).toEqual(['10000', '10000', '5000']);
    expect(never.sent[0]).toContain('async () => (window.ready\\n)');
    const thrown = fakePage({ 'Runtime.evaluate': { exceptionDetails: { text: 'Uncaught', exception: { description: 'ReferenceError: ready is not defined' } } } });
    await expect(thrown.page.ports.runScript(4, '1', { ...NO_WAIT, until: 'ready' }))
      .resolves.toEqual({ refused: 'tab 4\'s --until threw: ReferenceError: ready is not defined' });
  });

  it('writes the answer to --out whatever its length, and says a file it could not write', async () => {
    const { page, folder } = fakePage({ 'Runtime.evaluate': { result: { value: 'short' } } });
    const out = path.join(folder, 'answer.txt');
    await expect(page.ports.runScript(4, 'document.title', { ...NO_WAIT, out })).resolves.toBe(`tab 4's script answered 5 characters: ${out}`);
    expect(readFileSync(out, 'utf8')).toBe('short');
    const missing = path.join(folder, 'no-such-folder', 'answer.txt');
    await expect(page.ports.runScript(4, 'document.title', { ...NO_WAIT, out: missing }))
      .resolves.toMatchObject({ refused: expect.stringContaining(`tab 4's answer could not be written to ${missing}: `) });
  });

  it('waits for a load and the selector, then prints a short answer and saves nothing', async () => {
    const { page, sent, waited, folder } = fakePage({ 'Runtime.evaluate': { result: { value: true } } });
    await expect(page.ports.runScript(4, 'await 1; document.title', { ...NO_WAIT, waitFor: '.job' })).resolves.toBe('tab 4\'s script answered:\ntrue');
    expect(waited).toEqual([0]);
    expect(sent[0]).toMatch(/^Runtime\.evaluate .*document\.querySelector\(\\".job\\"\), 10000\)/);
    expect(sent[1]).toBe('Runtime.evaluate {"expression":"{\\nawait 1; document.title\\n}","awaitPromise":true,"replMode":true,"objectGroup":"browser-eval"} in 15s');
    expect(existsSync(folder) && readdirSync(folder).length > 0).toBe(false);
  });

  it('prints a string as it is, anything else as JSON, and answers nothing for undefined', async () => {
    const titled = fakePage({ 'Runtime.evaluate': { result: { value: 'Engineer' } } });
    await expect(titled.page.ports.runScript(4, 'document.title', NO_WAIT)).resolves.toBe('tab 4\'s script answered:\nEngineer');
    const listed = fakePage({ 'Runtime.evaluate': { result: { value: [{ title: 'Engineer' }] } } });
    await expect(listed.page.ports.runScript(4, 'jobs()', NO_WAIT))
      .resolves.toBe('tab 4\'s script answered:\n[\n  {\n    "title": "Engineer"\n  }\n]');
    const quiet = fakePage({ 'Runtime.evaluate': { result: { type: 'undefined' } } });
    await expect(quiet.page.ports.runScript(4, 'void 0', NO_WAIT)).resolves.toBe('tab 4\'s script answered nothing');
  });

  it('saves an answer past the inline limit to a file and prints its length, path and head', async () => {
    const long = 'x'.repeat(INLINE_ANSWER_CHARACTERS + 1);
    const text = fakePage({ 'Runtime.evaluate': { result: { value: long } } });
    const file = path.join(text.folder, 'tab-4-2026-11-20T12-00-00-000Z.txt');
    await expect(text.page.ports.runScript(4, 'page()', NO_WAIT))
      .resolves.toBe(`tab 4's script answered ${long.length} characters: ${file}\nits first ${ANSWER_HEAD_CHARACTERS}:\n${long.slice(0, ANSWER_HEAD_CHARACTERS)}`);
    expect(readFileSync(file, 'utf8')).toBe(long);
    const listed = fakePage({ 'Runtime.evaluate': { result: { value: [long] } } });
    const said = await listed.page.ports.runScript(4, 'jobs()', NO_WAIT);
    const saved = String(said).split('\n')[0].split(': ')[1];
    expect(JSON.parse(readFileSync(saved, 'utf8'))).toEqual([long]);
    expect(saved).toMatch(/\.json$/);
    const atLimit = fakePage({ 'Runtime.evaluate': { result: { value: long.slice(1) } } });
    await expect(atLimit.page.ports.runScript(4, 'page()', NO_WAIT)).resolves.toBe(`tab 4's script answered:\n${long.slice(1)}`);
  });

  it('refuses a selector that never matched, and says what the script threw', async () => {
    const waited = fakePage({ 'Runtime.evaluate': { result: { value: false } } });
    await expect(waited.page.ports.runScript(4, '1', { ...NO_WAIT, waitFor: '.job' })).resolves.toEqual({ refused: 'nothing in tab 4 matched .job in 10 seconds; tab 4 shows about:blank' });
    expect(waited.sent).toHaveLength(1);
    // The tab still on the address that failed to load (about:blank here) says the failure, not the address.
    const failed = fakePage({ 'Runtime.evaluate': { result: { value: false } }, landed: { url: 'about:blank', reason: 'connection refused' } });
    await expect(failed.page.ports.runScript(4, '1', { ...NO_WAIT, waitFor: '.ready' }))
      .resolves.toEqual({ refused: 'nothing in tab 4 matched .ready in 10 seconds; tab 4 failed to load about:blank: connection refused' });
    const thrown = fakePage({ 'Runtime.evaluate': { exceptionDetails: { text: 'Uncaught', exception: { description: 'ReferenceError: jobs is not defined\n    at <anonymous>' } } } });
    await expect(thrown.page.ports.runScript(4, 'jobs()', NO_WAIT)).resolves.toEqual({ refused: 'tab 4\'s script threw: ReferenceError: jobs is not defined' });
    const unfinished = fakePage({ 'Runtime.evaluate': { exceptionDetails: { text: 'Uncaught', exception: { description: 'SyntaxError: Unexpected token \'}\'' } } } });
    await expect(unfinished.page.ports.runScript(4, 'jobs(', NO_WAIT)).resolves.toEqual({
      refused: 'tab 4\'s script threw: SyntaxError: Unexpected token \'}\'; the script runs inside braces, so one that ends unfinished fails on their closing }',
    });
  });

  it('prints a value JSON cannot carry as its text, and a null as JSON, not as no answer', async () => {
    const notANumber = fakePage({ 'Runtime.evaluate': { result: { type: 'number', unserializableValue: 'NaN' } } });
    await expect(notANumber.page.ports.runScript(4, '0 / 0', NO_WAIT)).resolves.toBe('tab 4\'s script answered:\nNaN');
    const empty = fakePage({ 'Runtime.evaluate': { result: { type: 'object', subtype: 'null', value: null } } });
    await expect(empty.page.ports.runScript(4, 'localStorage.getItem("theme")', NO_WAIT)).resolves.toBe('tab 4\'s script answered:\nnull');
  });

  it('says under the answer when the tab drew no frame after the script', async () => {
    const { page } = fakePage({ 'Runtime.evaluate': { result: { value: 1 } }, drew: false });
    await expect(page.ports.runScript(4, '1', NO_WAIT)).resolves.toMatch(/^tab 4's script answered:\n1\ntab 4 drew no frame in 500 ms/);
  });

  it('counts a tab whose frame check failed as drawing', async () => {
    const { page } = fakePage({ 'Runtime.evaluate': { result: { value: 1 } }, drew: new PageTimeout(4, 'Runtime.evaluate', 15) });
    await expect(page.ports.runScript(4, '1', NO_WAIT)).resolves.toBe('tab 4\'s script answered:\n1');
  });

  it('stops a script still running when the protocol gives up waiting, a throwaway script after it', async () => {
    const { page, sent } = fakePage({ 'Runtime.evaluate': new PageTimeout(4, 'Runtime.evaluate', 15) });
    await expect(page.ports.runScript(4, 'for (;;) {}', NO_WAIT)).resolves.toEqual({
      refused: 'tab 4\'s script did not answer in 15 seconds: one still running was stopped,'
        + ' but one awaiting a timer or promise was not, and `browser reload` ends it; --timeout gives a script up to 120',
    });
    expect(sent.slice(1)).toEqual(['Runtime.terminateExecution {}', 'Runtime.evaluate {"expression":"0"}']);
    const longest = fakePage({ 'Runtime.evaluate': new PageTimeout(4, 'Runtime.evaluate', 120) });
    await expect(longest.page.ports.runScript(4, 'for (;;) {}', { ...NO_WAIT, timeout: 120 })).resolves.toEqual({
      refused: 'tab 4\'s script did not answer in 120 seconds: one still running was stopped,'
        + ' but one awaiting a timer or promise was not, and `browser reload` ends it',
    });
  });
});

describe('browserFileReadRule', () => {
  it('names the folder as an absolute path, a Windows drive included', () => {
    expect(browserFileReadRule('/home/me/.config/Dashboard')).toBe('Read(//home/me/.config/Dashboard/browser-files/**)');
    expect(browserFileReadRule('C:\\Users\\me\\AppData\\Roaming\\Dashboard')).toBe('Read(//c/Users/me/AppData/Roaming/Dashboard/browser-files/**)');
  });
});

describe('a region snapshot and what an act changed', () => {
  // A page whose tree is the one `tree` holds when asked: a form (node 20) with a heading and two
  // fields, then a button outside it.
  const box = (id: string, role: string, name: string, node: number, more: Record<string, unknown> = {}) =>
    ({ nodeId: id, role: { value: role }, name: { value: name }, backendDOMNodeId: node, ...more });
  const page = (value: string, extra: Record<string, unknown>[] = []) => [
    box('1', 'RootWebArea', 'Apply', 1, { childIds: ['2', '6', ...extra.map((node) => String(node.nodeId))] }),
    box('2', 'form', 'Application', 20, { childIds: ['3', '4', '5'] }),
    box('3', 'heading', 'You', 21),
    box('4', 'textbox', 'Name', 22, { value: { value } }),
    box('5', 'textbox', 'Email', 23),
    box('6', 'button', 'Help', 24),
    ...extra,
  ];
  const region = () => {
    let tree = page('');
    const made = fakePage({
      'Accessibility.getFullAXTree': () => ({ nodes: tree }),
      'DOM.getDocument': { root: { nodeName: '#document' } },
      'Runtime.evaluate': (parameters: Record<string, unknown>) =>
        (String(parameters.expression).includes('#nothing') ? { result: { subtype: 'null', value: null } } : { result: { objectId: 'form-object' } }),
      'DOM.describeNode': { node: { backendNodeId: 20 } },
    });
    return { ...made, set: (next: Record<string, unknown>[]) => { tree = next; } };
  };

  it('snapshots only inside a selector or the section near a ref, keeping each node\'s ref', async () => {
    const { page: tab } = region();
    await expect(tab.reads.snapshot('3:1', 4, { selector: null, near: 'e3' })).resolves.toEqual({ refused: 'e3 is not on tab 4\'s page now; take a whole snapshot' });
    await expect(tab.reads.snapshot('3:1', 4, { selector: 'form', near: null }))
      .resolves.toBe('tab 4: 2 elements in form\nin "You":\ne1 textbox "Name"\ne2 textbox "Email"');
    await expect(tab.reads.snapshot('3:1', 4, { selector: null, near: null }))
      .resolves.toBe('tab 4: 3 elements\nin "You":\ne1 textbox "Name"\ne2 textbox "Email"\noutside any section:\ne3 button "Help"');
    await expect(tab.reads.snapshot('3:1', 4, { selector: null, near: 'e3' })).resolves.toBe('tab 4: 1 elements near e3\ne3 button "Help"');
    await expect(tab.reads.snapshot('3:1', 4, { selector: '#nothing', near: null })).resolves.toEqual({ refused: 'nothing in tab 4 matches #nothing' });
  });

  it('answers an act with what changed since the last look, a new element taking the next ref', async () => {
    const { page: tab, set } = region();
    await tab.reads.snapshot('3:1', 4, { selector: null, near: null });
    set(page('Ada', [box('7', 'button', 'Remove', 25)]));
    await expect(tab.ports.changesAfter(4, inPage(22))).resolves.toBe('changed: e1 textbox "Name" = "Ada"\nnew: e4 button "Remove"');
    expect(tab.ports.refsOf(4).get('e4')).toEqual(inPage(25));
    await expect(tab.ports.changesAfter(4, null)).resolves.toBe('nothing on the page changed');
  });

  it('tells an act against the last look answered, not a refused one', async () => {
    const { page: tab, set } = region();
    await tab.reads.snapshot('3:1', 4, { selector: null, near: null });
    set(page('', [box('7', 'button', 'Retry', 25)]));
    await expect(tab.reads.snapshot('3:1', 4, { selector: null, near: 'e9' })).resolves.toHaveProperty('refused');
    await expect(tab.ports.changesAfter(4, null)).resolves.toBe('new: e4 button "Retry"');
  });
});
