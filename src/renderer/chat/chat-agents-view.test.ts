import { afterEach, expect, it, vi } from 'vitest';
import { applyTaskMessage } from '../../shared/chat/chat-tasks';
import { viewerOverlay } from '../app/overlay';
import { createAgentsView } from './chat-agents-view';
import { FILE_LINK } from './chat-file-links';

vi.mock('../app/overlay', () => ({ viewerOverlay: vi.fn(), searchOverlay: vi.fn() }));

const ignored = () => undefined;

// No DOM here, so the elements are stand-ins with only what opening the view and a click on a file link use.
class FakeElement extends EventTarget {
  dataset = {};
  parentElement = null;
  setAttribute = ignored;
  append = ignored;
  closest(selector: string): FakeElement | null { return selector === `.${FILE_LINK}` ? this : null; }
}

afterEach(() => vi.unstubAllGlobals());

it('puts an agent\'s conversation away before opening a file link clicked in it', () => {
  vi.stubGlobal('document', { createElement: () => new FakeElement() });
  vi.stubGlobal('Element', FakeElement);
  vi.stubGlobal('HTMLImageElement', class {});
  vi.stubGlobal('MutationObserver', class { observe = ignored; });
  const calls: unknown[] = [];
  vi.mocked(viewerOverlay).mockReturnValue(() => calls.push('close'));
  const started = { type: 'system', subtype: 'task_started', task_id: 'a', tool_use_id: 'call', task_type: 'local_agent', description: 'Look' };
  const tasks = applyTaskMessage([], started, 0);
  const say = { openFile: (file: string, line?: number) => calls.push([file, line]), onNotice: ignored };
  createAgentsView(
    () => ({ tasks, finished: [], agents: {} }) as unknown as ReturnType<Parameters<typeof createAgentsView>[0]>,
    say as unknown as Parameters<typeof createAgentsView>[1], () => calls.push('back'),
  ).open(tasks[0]);

  const link = Object.assign(new FakeElement(), { dataset: { file: '/w/a.ts', line: '12' } });
  const click = new Event('click', { cancelable: true });
  Object.defineProperty(click, 'target', { value: link });
  vi.mocked(viewerOverlay).mock.calls[0][1].dispatchEvent(click);

  expect(calls).toEqual(['close', 'back', ['/w/a.ts', 12]]);
});
