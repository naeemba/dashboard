import { MODE_GLYPHS } from '../app/icons';
import { baseButton } from '../parts/button';
import { isOnManager, moreSection, TABS, tabOf } from '../../shared/manager/manager-sections';
import type { Mode } from '../../shared/keys/modes';
import { MODE_NAMES } from '../keys/help';

export type SectionStrip = { element: HTMLElement; render(mode: Mode): void };

// The pages the strip names in the pages section's place, one name each.
export type StripPages = { titles(): string[]; current(): number; show(index: number): void };

// The names along the top of the manager page. It sits above the views rather than inside one, because
// it has to be on screen whichever tab is showing — a strip that vanished with its own
// section would be a strip you could only see from one place.
//
// It holds no state. Which section is current is the page's mode, which the renderer already keeps, and
// which page is the pages view's, so this is handed the answer on every redraw rather than keeping a
// second copy to go stale.
export function createSectionStrip(onPick: (mode: Mode) => void, pages: StripPages): SectionStrip {
  const element = document.createElement('nav');
  element.className = 'section-strip';
  // A press on a name does not focus it; the click still goes to that section.
  element.addEventListener('mousedown', (event) => event.preventDefault());
  // A click goes to that section, which is what the key does. Every control in this app answers the
  // keyboard first and the pointer to the same place.
  //
  // It takes no keyboard: the previous and next section keys already walk the strip. Tab skips it. A
  // name that held focus would be one more place a bare Enter has to be
  // told apart from the section's own Enter.
  const name = (mode: Mode, title: string, pick: () => void): HTMLButtonElement => {
    const item = baseButton({ text: title, glyph: MODE_GLYPHS[mode], onPress: pick });
    item.classList.add('section-name');
    item.tabIndex = -1;
    return item;
  };
  const pageNames = document.createElement('span');
  pageNames.className = 'section-pages';
  let titles: string[] = [];
  const names: { item: HTMLButtonElement; mode: Mode; title: string }[] = [];
  for (const section of TABS) {
    if (section.mode === 'pages') {
      element.append(pageNames);
      continue;
    }
    const item = name(section.mode, section.name, () => onPick(section.mode));
    element.append(item);
    names.push({ item, mode: section.mode, title: section.name });
  }

  return {
    element,
    render(mode: Mode): void {
      const section = moreSection(mode);
      for (const each of names) {
        each.item.hidden = !isOnManager(each);
        each.item.classList.toggle('current', each.mode === tabOf(mode));
        // The section open under More has no name of its own along the strip, so More says it.
        if (each.mode === 'more') each.item.lastElementChild!.textContent = section ? `${each.title} · ${MODE_NAMES[section.mode]}` : each.title;
      }
      // The same array until the pages are read again (pages-view.ts).
      const now = pages.titles();
      if (now !== titles) {
        titles = now;
        pageNames.replaceChildren(...now.map((title, index) => name('pages', title, () => {
          pages.show(index);
          onPick('pages');
        })));
      }
      pageNames.hidden = !isOnManager({ mode: 'pages' });
      [...pageNames.children].forEach((item, index) => item.classList.toggle('current', mode === 'pages' && index === pages.current()));
    },
  };
}
