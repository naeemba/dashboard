import { iconOnlyButton } from '../app/icons';
import { mainReading, type Page } from '../app/page';
import { hasCollapsibleMain } from '../app/page-keyboard';
import { paneState } from '../panes/pane-state';

// Main's button at the top of the rail: lit while main is open, with main's state dot, so a collapsed main is
// still seen working or waiting on you. A click does what main's key does. Not on the manager's page, whose
// main does not collapse, nor on a project whose folder has gone.

export function mainButtonTitle(word: string, isCollapsed: boolean, key: string | null): string {
  return `Main: ${word} · ${isCollapsed ? 'bring it back' : 'collapse it'}${key === null ? '' : ` (${key})`}`;
}

export function createMainButton(toggle: () => void, binding: () => string | null): { element: HTMLElement; render(page: Page | undefined): void } {
  const element = iconOnlyButton('drawer-tool drawer-main', 'comments', 'Main', toggle);
  const dot = document.createElement('i');
  element.append(dot);
  return {
    element,
    render(page) {
      element.hidden = page === undefined || !hasCollapsibleMain(page);
      if (page === undefined || element.hidden) return;
      const { dot: colour, word } = paneState(mainReading(page.slot));
      dot.className = `session-dot ${colour}`;
      element.classList.toggle('active', !page.isMainCollapsed);
      element.setAttribute('aria-pressed', String(!page.isMainCollapsed));
      element.title = mainButtonTitle(word, page.isMainCollapsed, binding());
      element.setAttribute('aria-label', element.title);
    },
  };
}
