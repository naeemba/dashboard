import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { applyTaskMessage } from '../../shared/chat/chat-tasks';
import { createLiveLineView } from './chat-live-line-view';
import { createTaskStrip } from './chat-task-strip';

const ignored = () => undefined;

// No DOM here, so the elements are stand-ins with only what the two views use.
const fakeElement = () => ({
  isConnected: false, hidden: false, textContent: '', style: {}, dataset: {}, children: [], classList: { contains: () => false },
  append: ignored, insertBefore: ignored, replaceChildren: ignored, addEventListener: ignored,
  contains: () => false, checkVisibility: () => true, querySelector: () => null, querySelectorAll: () => [],
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('document', { createElement: fakeElement, activeElement: null });
  vi.stubGlobal('ResizeObserver', class { observe = ignored; });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// A timer left running holds the closed pane's whole conversation in memory.
function expectClockToEndWith(element: HTMLElement): void {
  Object.assign(element, { isConnected: true });
  vi.advanceTimersByTime(3000);
  expect(vi.getTimerCount()).toBe(1);

  Object.assign(element, { isConnected: false });
  vi.advanceTimersByTime(3000);
  expect(vi.getTimerCount()).toBe(0);
}

it('ticks the live line each second, until its pane is closed mid-turn', () => {
  const tick = vi.fn();
  const line = createLiveLineView(tick, { job: ignored, task: ignored, turn: ignored });
  line.draw({ entries: [], jobs: [], tasks: [], turnStarted: Date.now(), now: Date.now() });
  expectClockToEndWith(line.element);
  expect(tick).toHaveBeenCalledTimes(3);
});

it('stops the task strip\'s clock once its pane is closed with a task running', () => {
  const strip = createTaskStrip({ open: ignored, stop: ignored, stopKey: () => null, onNotice: ignored }, ignored);
  const started = { type: 'system', subtype: 'task_started', task_id: 'a', task_type: 'local_bash', description: 'sleep 60' };
  strip.render(applyTaskMessage([], started, Date.now()), []);
  expectClockToEndWith(strip.element);
});
