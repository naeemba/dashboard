import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { applyTaskMessage } from '../../shared/chat/chat-tasks';
import type { ChatEntry } from '../../shared/chat/chat-transcript';
import { viewerOverlay } from '../app/overlay';
import { createAgentsView } from './chat-agents-view';
import { DIAGRAM } from './chat-diagram-view';
import { FILE_LINK } from './chat-file-links';

vi.mock('../app/overlay', () => ({ viewerOverlay: vi.fn(), searchOverlay: vi.fn() }));

const ignored = () => undefined;

// No DOM here, so the elements are stand-ins with only what the sheet, its entries and a click on a file link use.
class FakeElement extends EventTarget {
  className = '';
  textContent = '';
  dataset = {};
  parentElement = null;
  children: FakeElement[] = [];
  classList = { add: ignored, remove: ignored, toggle: ignored };
  setAttribute = ignored;
  scrollIntoView = ignored;
  append(...added: FakeElement[]): void { this.children.push(...added); }
  contains(other: FakeElement): boolean { return other === this || this.children.some((child) => child.contains(other)); }
  checkVisibility(): boolean { return true; }
  querySelectorAll(selectors: string): FakeElement[] {
    return this.children.flatMap((child) => [
      ...(selectors.split(', ').includes(`.${child.className}`) ? [child] : []), ...child.querySelectorAll(selectors),
    ]);
  }
  closest(selector: string): FakeElement | null { return selector === `.${FILE_LINK}` ? this : null; }
}
class FakeDetails extends FakeElement { open = false; }

let calls: unknown[];

beforeEach(() => {
  calls = [];
  vi.stubGlobal('document', { createElement: (tag: string) => (tag === 'details' ? new FakeDetails() : new FakeElement()) });
  vi.stubGlobal('Element', FakeElement);
  vi.stubGlobal('HTMLDetailsElement', FakeDetails);
  vi.stubGlobal('HTMLImageElement', class {});
  vi.stubGlobal('MutationObserver', class { observe = ignored; });
  vi.mocked(viewerOverlay).mockReturnValue(() => calls.push('close'));
});

afterEach(() => vi.unstubAllGlobals());

// An agent's sheet holding these entries, and what its dialog was given to answer the keys with.
function openSheet(entries: ChatEntry[] = []) {
  const started = { type: 'system', subtype: 'task_started', task_id: 'a', tool_use_id: 'call', task_type: 'local_agent', description: 'Look' };
  const tasks = applyTaskMessage([], started, 0);
  const keys: Record<string, string> = { 'claude-copy': 'Alt+C', 'claude-image': 'Alt+I' };
  const say = {
    openFile: (file: string, line?: number) => calls.push([file, line]),
    onNotice: ignored,
    binding: (name: string) => keys[name] ?? null,
  };
  createAgentsView(
    () => ({ tasks, finished: [], agents: { call: entries } }) as unknown as ReturnType<Parameters<typeof createAgentsView>[0]>,
    say as unknown as Parameters<typeof createAgentsView>[1], () => calls.push('back'),
  ).open(tasks[0]);

  const [, log, options] = vi.mocked(viewerOverlay).mock.lastCall!;
  const head = options!.head as unknown as FakeElement;
  return {
    log: log as unknown as FakeElement,
    press: (key: string, code: string, altKey = false) => options!.keys!(
      { key, code, altKey, ctrlKey: false, metaKey: false, shiftKey: false, preventDefault: ignored } as unknown as KeyboardEvent,
    ),
    enter: () => options!.enter!(),
    note: () => head.children.find((child) => child.className === 'chat-agent-note')!.textContent,
  };
}

// A click as it reaches the log's listener: untrusted, as the click a key makes is.
function clickIn(log: FakeElement, target: FakeElement): void {
  const click = new Event('click', { bubbles: true, cancelable: true });
  Object.defineProperty(click, 'target', { value: target });
  log.dispatchEvent(click);
}

it('puts an agent\'s conversation away before opening a file link clicked in it', () => {
  const { log } = openSheet();

  const link = Object.assign(new FakeElement(), { dataset: { file: '/w/a.ts', line: '12' } });
  clickIn(log, link);

  expect(calls).toEqual(['close', 'back', ['/w/a.ts', 12]]);
});

it('clears the copy key\'s note on a folded tool call once Enter unfolds the call', () => {
  const sheet = openSheet([{ kind: 'tool', id: 'bash', name: 'Bash', input: { command: 'ls' }, result: null }]);
  sheet.press('ArrowUp', 'ArrowUp');
  sheet.press('c', 'KeyC', true);
  expect(sheet.note()).toContain('once unfolded');

  sheet.enter();

  expect((sheet.log.children[0] as FakeDetails).open).toBe(true);
  expect(sheet.note()).toBe('');
});

it('steps the image key through the pictures and the copy key through the blocks of every message, selecting none', () => {
  const call = (id: string): ChatEntry => ({ kind: 'tool', id, name: 'Bash', input: { command: 'ls' }, result: null });
  const { log, press } = openSheet([call('one'), call('two')]);
  const clicked: string[] = [];
  const target = (className: string, name: string): FakeElement => {
    const element: FakeElement = Object.assign(new FakeElement(), {
      className, closest: () => null, click: () => { clicked.push(name); clickIn(log, element); },
    });
    return element;
  };
  log.children[0].append(target(DIAGRAM, 'picture 1'), target('chat-copy', 'block 1'));
  log.children[1].append(target(DIAGRAM, 'picture 2'), target('chat-copy', 'block 2'));

  for (let time = 0; time < 3; time += 1) press('i', 'KeyI', true);
  for (let time = 0; time < 3; time += 1) press('c', 'KeyC', true);

  expect(clicked).toEqual(['picture 1', 'picture 2', 'picture 1', 'block 1', 'block 2', 'block 1']);
});
