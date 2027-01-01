import { beforeEach, describe, expect, it } from 'vitest';
import { DIAGRAM } from './chat-diagram-view';
import { PDF_TILE, type DrawnEntry } from './chat-entries';
import { createSelection } from './chat-selection';

type Picture = { name: string; selector: string; isVisible?: boolean };

const image = (name: string): Picture => ({ name, selector: 'img' });
const diagram = (name: string): Picture => ({ name, selector: `.${DIAGRAM}` });
const pdf = (name: string): Picture => ({ name, selector: `.${PDF_TILE}` });
const folded = (picture: Picture): Picture => ({ ...picture, isVisible: false });

describe('the image key', () => {
  let opened: string[];
  beforeEach(() => { opened = []; });

  // An entry of the page holding these pictures, in this order.
  function entry(pictures: Picture[]): DrawnEntry {
    const targets = pictures.map(({ name, selector, isVisible = true }) => ({
      selector, checkVisibility: () => isVisible, click: () => { opened.push(name); },
    }));
    const element = {
      classList: { add: () => undefined, remove: () => undefined },
      scrollIntoView: () => undefined,
      querySelectorAll: (selectors: string) => targets.filter(({ selector }) => selectors.split(', ').includes(selector)),
    };
    return { element: element as unknown as HTMLElement } as DrawnEntry;
  }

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
