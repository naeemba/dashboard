import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DIAGRAM } from './chat-diagram-view';
import { PDF_TILE } from './chat-entries';
import { followLinks } from './chat-screen-links';

const ignored = () => undefined;

// No DOM here, so the elements are stand-ins with only what a press, a click and a viewer use.
class FakeElement extends EventTarget {
  className = '';
  tabIndex: number | undefined;
  dataset = {};
  parentElement: FakeElement | null = null;
  append(...children: FakeElement[]): void { for (const child of children) child.parentElement = this; }
  remove(): void { this.parentElement = null; }
  focus(): void { page.activeElement = this; }
  contains(other: FakeElement | null): boolean { return other !== null && pathOf(other).includes(this); }
  get isConnected(): boolean { return pathOf(this).includes(page.body); }
  closest(selector: string): FakeElement | null {
    const selectors = selector.split(', ');
    return pathOf(this).find((each) => (each instanceof FakeImage && selectors.includes('img'))
      || each.className.split(' ').some((name) => selectors.includes(`.${name}`))) ?? null;
  }
  querySelector(): null { return null; }
  cloneNode(): FakeElement { return Object.assign(new FakeElement(), { className: this.className }); }
}
class FakeImage extends FakeElement { src = 'data:image/png;base64,'; }

const pathOf = (element: FakeElement): FakeElement[] =>
  [element, ...(element.parentElement ? pathOf(element.parentElement) : [])];

class FakeDocument extends EventTarget {
  body = new FakeElement();
  activeElement = this.body;
  createElement(tag: string): FakeElement { return tag === 'img' ? new FakeImage() : new FakeElement(); }
}

let page: FakeDocument;
let screen: FakeElement;
let prompt: FakeElement;

beforeEach(() => {
  page = new FakeDocument();
  vi.stubGlobal('document', page);
  vi.stubGlobal('Element', FakeElement);
  vi.stubGlobal('HTMLElement', FakeElement);
  vi.stubGlobal('HTMLImageElement', FakeImage);
  vi.stubGlobal('MutationObserver', class { observe = ignored; });
  screen = new FakeElement();
  prompt = new FakeElement();
  prompt.className = 'prompt';
  prompt.tabIndex = 0;
  page.body.append(screen);
  screen.append(prompt);
  const options = { bridge: { readPdf: () => Promise.resolve({ data: '' }) }, slot: 1, onError: ignored };
  followLinks(
    screen as unknown as HTMLElement, { element: screen as unknown as HTMLElement, drawn: () => [] },
    options as unknown as Parameters<typeof followLinks>[2], ignored,
  );
  prompt.focus();
});

afterEach(() => vi.unstubAllGlobals());

function send(type: string, target: FakeElement, fields: object = {}): Event {
  const event = Object.assign(new Event(type, { cancelable: true }), fields);
  Object.defineProperty(event, 'target', { value: target });
  for (const each of [page, ...pathOf(target)]) each.dispatchEvent(event);
  return event;
}

// As the browser does it: a press nobody prevented moves the keyboard to what it landed in, or to nothing.
function click(target: FakeElement): { isDraggable: boolean } {
  const press = send('mousedown', target);
  if (!press.defaultPrevented) (pathOf(target).find((each) => each.tabIndex !== undefined) ?? page.body).focus();
  send('click', target);
  return { isDraggable: !press.defaultPrevented };
}

async function closeViewer(): Promise<void> {
  await vi.waitFor(() => expect(page.activeElement.className).toBe('dialog-body'));
  send('keydown', page.activeElement, { key: 'Escape' });
}

it('gives the keyboard back to the prompt once a clicked image is closed, and leaves the image draggable', async () => {
  const image = new FakeImage();
  screen.append(image);
  expect(click(image).isDraggable).toBe(true);
  await closeViewer();
  expect(page.activeElement.className).toBe('prompt');
});

it('gives the keyboard back to the prompt once a clicked PDF is closed', async () => {
  const tile = new FakeElement();
  tile.className = PDF_TILE;
  screen.append(tile);
  click(tile);
  await closeViewer();
  expect(page.activeElement.className).toBe('prompt');
});

it('gives the keyboard back to where it was once a diagram clicked in a plan waiting for approval is closed', async () => {
  const plan = new FakeElement();
  plan.className = 'chat-ask';
  plan.tabIndex = -1;
  const diagram = new FakeElement();
  diagram.className = DIAGRAM;
  screen.append(plan);
  plan.append(diagram);
  click(diagram);
  await closeViewer();
  expect(page.activeElement.className).toBe('prompt');
});

it('leaves the keyboard on an attached thumbnail once its image is closed', async () => {
  const thumbnail = new FakeElement();
  thumbnail.className = 'chat-attached-image';
  thumbnail.tabIndex = -1;
  const image = new FakeImage();
  screen.append(thumbnail);
  thumbnail.append(image);
  click(image);
  await closeViewer();
  expect(page.activeElement.className).toBe('chat-attached-image');
});

it('leaves the keyboard off the prompt after a click on something that is not a picture', () => {
  const text = new FakeElement();
  screen.append(text);
  click(text);
  expect(page.activeElement).toBe(page.body);
});
