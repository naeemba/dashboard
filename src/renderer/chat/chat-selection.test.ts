import { beforeEach, describe, expect, it } from 'vitest';
import { DIAGRAM } from './chat-diagram-view';
import { PDF_TILE, type DrawnEntry } from './chat-entries';
import { createSelection, createSheetWalk, type SheetCommand } from './chat-selection';

type Picture = { name: string; selector: string; isVisible?: boolean };

const image = (name: string): Picture => ({ name, selector: 'img' });
const diagram = (name: string): Picture => ({ name, selector: `.${DIAGRAM}` });
const codeBlock = (name: string): Picture => ({ name, selector: '.chat-copy' });
const pdf = (name: string): Picture => ({ name, selector: `.${PDF_TILE}` });
const folded = (picture: Picture): Picture => ({ ...picture, isVisible: false });

let opened: string[];
let scrolled: string[];
beforeEach(() => { opened = []; scrolled = []; });

const drawTarget = ({ name, selector, isVisible = true }: Picture) => ({
  selector, checkVisibility: () => isVisible, click: () => { opened.push(name); },
  scrollIntoView: () => { scrolled.push(name); },
  parentElement: { scrollIntoView: () => { scrolled.push(`around ${name}`); } },
});

// An entry of the page holding these pictures, in this order. Each picture object keeps one element, so a
// test can change the array between presses: a new object is a picture drawn again.
function entry(pictures: Picture[]): DrawnEntry {
  const elements = new Map<Picture, ReturnType<typeof drawTarget>>();
  const targetOf = (picture: Picture) => {
    const element = elements.get(picture) ?? drawTarget(picture);
    elements.set(picture, element);
    return element;
  };
  const element = {
    classList: { add: () => undefined, remove: () => undefined },
    scrollIntoView: () => undefined,
    querySelectorAll: (selectors: string) => pictures.map(targetOf).filter(({ selector }) => selectors.split(', ').includes(selector)),
  };
  return { element: element as unknown as HTMLElement } as DrawnEntry;
}

describe('the image key', () => {
  function selectionOf(...messages: Picture[][]) {
    const drawn = messages.map(entry);
    const selection = createSelection(() => drawn, () => drawn.map(({ element }) => element), () => undefined);
    selection.select(0);
    return selection;
  }

  it('opens diagrams and images in the order they appear, then PDFs, then starts over', () => {
    const selection = selectionOf([pdf('paper'), diagram('flow'), image('shot'), diagram('sequence')]);
    for (let press = 0; press < 5; press += 1) selection.press('image');
    expect(opened).toEqual(['flow', 'shot', 'sequence', 'paper', 'flow']);
  });

  it('starts from the first picture again once the selection has moved', () => {
    const selection = selectionOf([image('first'), image('second'), image('third')], [image('other')]);
    selection.press('image');
    selection.press('image');
    selection.select(1);
    selection.select(0);
    selection.press('image');
    expect(opened).toEqual(['first', 'second', 'first']);
  });

  it('passes over a picture that is not visible', () => {
    const selection = selectionOf([folded(diagram('hidden')), image('shown'), folded(pdf('hidden paper'))]);
    selection.press('image');
    selection.press('image');
    expect(opened).toEqual(['shown', 'shown']);
  });
});

describe.each<[SheetCommand, (name: string) => Picture]>([
  ['image', image],
  ['copy', codeBlock],
])("the %s key in a subagent's sheet", (command, target) => {
  const message = [target('second'), target('third')];
  const sheet = entry([target('first'), ...message, target('fourth')]).element;

  it('steps through everything the sheet shows, from the top, with no message selected', () => {
    const walk = createSheetWalk(() => undefined);
    for (let press = 0; press < 5; press += 1) walk.press(command, sheet, null);
    expect(opened).toEqual(['first', 'second', 'third', 'fourth', 'first']);
  });

  it('steps only through the selected message', () => {
    const walk = createSheetWalk(() => undefined);
    const selected = entry(message).element;
    for (let press = 0; press < 3; press += 1) walk.press(command, sheet, selected);
    expect(opened).toEqual(['second', 'third', 'second']);
  });

  it('starts from the top again after a restart', () => {
    const walk = createSheetWalk(() => undefined);
    walk.press(command, sheet, null);
    walk.press(command, sheet, null);
    walk.restart();
    walk.press(command, sheet, null);
    expect(opened).toEqual(['first', 'second', 'first']);
  });

  it('neither repeats nor skips one when another appears above the last pressed', () => {
    const walk = createSheetWalk(() => undefined);
    const shown = [target('first'), target('second'), target('third')];
    const growing = entry(shown).element;
    walk.press(command, growing, null);
    walk.press(command, growing, null);
    shown.unshift(target('late'));
    walk.press(command, growing, null);
    expect(opened).toEqual(['first', 'second', 'third']);
  });

  it('goes on with the one after when the last pressed was drawn again', () => {
    const walk = createSheetWalk(() => undefined);
    const shown = [target('first'), target('second'), target('third')];
    const redrawn = entry(shown).element;
    walk.press(command, redrawn, null);
    walk.press(command, redrawn, null);
    shown[1] = target('second');
    walk.press(command, redrawn, null);
    expect(opened).toEqual(['first', 'second', 'third']);
  });

  it('says the conversation, or the selected entry, has nothing to press', () => {
    const notices: string[] = [];
    const walk = createSheetWalk((message) => { notices.push(message); });
    const empty = entry([]).element;
    walk.press(command, empty, null);
    walk.press(command, sheet, empty);
    expect(notices).toEqual([
      expect.stringMatching(/^This conversation has no /),
      expect.stringMatching(/^This entry has no /),
    ]);
    expect(opened).toEqual([]);
  });
});

describe("the image and copy keys together in a subagent's sheet", () => {
  it('keep a place each when pressed in turn', () => {
    const walk = createSheetWalk(() => undefined);
    const sheet = entry([image('picture 1'), codeBlock('block 1'), image('picture 2'), codeBlock('block 2')]).element;
    for (const command of ['image', 'copy', 'image', 'copy'] as const) walk.press(command, sheet, null);
    expect(opened).toEqual(['picture 1', 'block 1', 'picture 2', 'block 2']);
  });

  it('scroll to the picture, and to the block before its copy button', () => {
    const walk = createSheetWalk(() => undefined);
    const sheet = entry([image('picture'), codeBlock('button')]).element;
    walk.press('image', sheet, null);
    walk.press('copy', sheet, null);
    expect(scrolled).toEqual(['picture', 'around button', 'button']);
  });
});
