import './pages.css';
import type { Action } from '../../shared/keys/actions';
import type { DashboardBridge } from '../../shared/app/bridge';
import type { Mode } from '../../shared/keys/modes';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { failureText } from '../../shared/errors/failure';
import { sectionStep } from '../../shared/manager/manager-sections';
import { isDrag, type Point } from '../app/is-drag';
import { askText, pageAction, rowKeys } from './page-actions';
import { GENERAL_FILE, WELCOME_PAGE, type PageFile } from '../../shared/pages/page-files';
import type { PageLive } from '../../shared/pages/page-live';
import { checkPage, pageTitle, parsePage, renderPage, type Page, type PageError } from '../../shared/pages/page-schema';
import { isActionOf } from '../keys/action-of';

export type PagesOptions = {
  bridge: DashboardBridge;
  // What the live blocks draw from, asked on each draw (pages-live.ts).
  live(): PageLive;
  // The text to the manager's terminal agent.
  ask(text: string): void;
  // Lands on the open project of that name; why not, else ''.
  openProject(name: string): string;
  // The tabs changed: the strip draws their names again.
  onChanged(): void;
  onError(message: string): void;
  onNotice(message: string): void;
};

export type PagesView = {
  element: HTMLElement;
  // The tabs' names in order, and which one shows.
  titles(): string[];
  current(): number;
  show(index: number): void;
  // Where the section keys go from `mode`, its page shown when that is one; null at an end (sectionStep).
  sectionMove(mode: Mode, direction: 'previous' | 'next'): Mode | null;
  // Draws the page again with what the app knows now; nothing changes on screen when nothing did.
  draw(): void;
  focus(entering: boolean): void;
  runAction(action: Action): void;
};

const WELCOME: PageFile = { file: GENERAL_FILE, text: WELCOME_PAGE };

// A row's own text: its checkbox changes with a tick, and a list nested in it is of other rows.
function rowText(row: HTMLElement): string {
  const own = row.cloneNode(true) as HTMLElement;
  for (const other of own.querySelectorAll('.page-box, ul, ol')) other.remove();
  return own.textContent ?? '';
}

// The manager's pages (docs/manager/README.md#pages): one Markdoc file each, drawn by page-schema.ts.
// The arrows walk its task items, links and buttons; Enter, or a click, does what one says.
export function createPagesView(options: PagesOptions): PagesView {
  const { bridge } = options;
  const element = document.createElement('div');
  element.className = 'view view-pages';
  element.tabIndex = -1;
  const errors = document.createElement('div');
  errors.className = 'page-errors';
  const body = document.createElement('div');
  body.className = 'page-body';
  element.append(errors, body);

  // Each tab's file, title, parsed page and errors, worked out once per read: a draw only fills in live data.
  type Tab = PageFile & { title: string; parsed: Page; found: PageError[] };
  const tabOf = (page: PageFile): Tab => {
    const parsed = parsePage(page.text);
    return { ...page, title: pageTitle(page.file, parsed), parsed, found: checkPage(parsed) };
  };
  let tabs: Tab[] = [tabOf(WELCOME)];
  let titles = tabs.map((tab) => tab.title);
  // Whether a file is behind the tabs: the welcome page is in none, and has nothing to tick.
  let onDisk = false;
  let index = 0;
  let selected = 0;
  let rows: HTMLElement[] = [];
  let keys: string[] = [];
  let drawn = '';
  let drawnFile = '';
  // A tick on its way to the file and back: a second one would be of a line already rewritten.
  let ticking = false;
  // The activate key is still down: its repeats are the one press, not a question each.
  let activateHeld = false;
  let errorsOf: Tab | undefined;

  const shown = (): Tab => tabs[index] ?? tabs[0];

  function paintSelection(scroll: boolean): void {
    rows.forEach((row, at) => row.classList.toggle('highlighted', at === selected));
    if (scroll) rows[selected]?.scrollIntoView({ block: 'nearest' });
  }

  function drawErrors(page: Tab): void {
    if (errorsOf === page) return;
    errorsOf = page;
    errors.hidden = page.found.length === 0;
    errors.replaceChildren(...page.found.map((found) => {
      const line = document.createElement('p');
      line.textContent = `${page.file}:${found.line}: ${found.message}`;
      return line;
    }));
  }

  // A chart whose spec is the same as one already drawn keeps that drawing: a live block changing beside
  // it redraws the page's HTML, and a chart drawn again would flash. Each drawing is taken once, so a
  // chart the page has twice stays in both places.
  function mountCharts(previous: HTMLElement[]): void {
    const charts = [...body.querySelectorAll<HTMLElement>('.page-chart')].filter((chart) => {
      const at = previous.findIndex((each) => each.dataset.spec === chart.dataset.spec);
      if (at === -1) return true;
      chart.replaceWith(...previous.splice(at, 1));
      return false;
    });
    if (charts.length === 0) return;
    void import('./page-chart').then(({ embedChart }) => {
      for (const chart of charts) {
        embedChart(chart, chart.dataset.spec ?? '').catch((error: unknown) => {
          chart.textContent = `Chart not drawn: ${failureText(error)}`;
        });
      }
    }, (error: unknown) => options.onError(`charts not loaded: ${failureText(error)}`));
  }

  function draw(): void {
    if (element.closest('[hidden]')) return;
    const page = shown();
    drawErrors(page);
    let html: string;
    try {
      html = renderPage(page.parsed, options.live());
    } catch (error: unknown) {
      html = '';
      options.onError(`${page.file} not drawn: ${failureText(error)}`);
    }
    // Another page's rows are no rows of this one, whatever they read.
    const heldKey = page.file === drawnFile ? keys[selected] : undefined;
    drawnFile = page.file;
    if (html === drawn) return;
    drawn = html;
    const previous = [...body.querySelectorAll<HTMLElement>('.page-chart')];
    // Markdoc escapes every text and attribute, and a page's own HTML is drawn as text (page-schema.ts).
    body.innerHTML = html;
    mountCharts(previous);
    rows = [...body.querySelectorAll<HTMLElement>('[data-action]')];
    // The arrows are the one way to a row: Tab would put a second selection beside theirs.
    for (const row of rows) if (row.matches('a, button')) row.tabIndex = -1;
    keys = rowKeys(rows.map((row) => ({ data: row.dataset, text: rowText(row) })));
    selected = heldIndex(keys, heldKey, selected);
    paintSelection(false);
  }

  function show(at: number): void {
    const next = clampIndex(at, tabs.length - 1);
    if (next !== index) {
      selected = 0;
      element.scrollTop = 0;
    }
    index = next;
    draw();
    options.onChanged();
  }

  async function read(): Promise<void> {
    try {
      const pages = await bridge.readPages();
      // Asked after the read, as the section keys may have moved on meanwhile.
      const { file } = shown();
      onDisk = pages.length > 0;
      tabs = (onDisk ? pages : [WELCOME]).map(tabOf);
      titles = tabs.map((tab) => tab.title);
      // The same page stays in front as others come and go.
      index = heldIndex(tabs.map((tab) => tab.file), file, index);
      draw();
      options.onChanged();
    } catch (error: unknown) {
      options.onError(`pages not read: ${failureText(error)}`);
    }
  }

  function activate(): void {
    const row = rows[selected];
    if (!row) return;
    const page = shown();
    const action = pageAction(row.dataset);
    switch (action.kind) {
      case 'tick': {
        if (!onDisk || ticking) return;
        ticking = true;
        const line = page.text.split('\n')[action.line] ?? '';
        // Read again whatever the answer: a refused tick is of an old page, and the watcher does not
        // see a write through a link.
        void bridge.tickPage(page.file, action.line, line, action.checked).then((answer) => {
          if ('refused' in answer) return options.onNotice(answer.refused);
          if (action.ask !== null) options.ask(askText(action.ask, page.file));
        }, (error: unknown) => options.onError(`${page.file} not ticked: ${failureText(error)}`)).then(read).finally(() => { ticking = false; });
        return;
      }
      case 'ask':
        options.ask(askText(action.text, page.file));
        return options.onNotice('asked the manager\'s agent');
      case 'open': {
        const { target } = action;
        if ('url' in target) return bridge.openExternal(target.url);
        if ('project' in target) {
          const refusal = options.openProject(target.project);
          return refusal === '' ? undefined : options.onNotice(refusal);
        }
        const at = onDisk ? tabs.findIndex((each) => each.file === `${target.page}.md`) : -1;
        return at === -1 ? options.onNotice(`no page ${target.page}.md in ~/.dashboard/pages`) : show(at);
      }
      case 'none': return;
    }
  }

  let pressedAt: Point = { x: 0, y: 0 };
  element.addEventListener('mousedown', (event) => { pressedAt = { x: event.clientX, y: event.clientY }; });
  // A click selects the row, then does what Enter does there, once for a double click. A link is a row
  // too: its own click would navigate the window, which refuses it.
  element.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) event.preventDefault();
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-action]') : null;
    if (!row) return;
    const at = rows.indexOf(row);
    if (at === -1) return;
    selected = at;
    paintSelection(false);
    // A drag over the row's text to copy it ends in a click too. Selected text alone does not tell: it
    // outlives a press on a button, and one on the selected words until after this click.
    if (isDrag(pressedAt, { x: event.clientX, y: event.clientY }) && window.getSelection()?.isCollapsed === false) return;
    if (event.detail <= 1) activate();
  });
  const release = (): void => { activateHeld = false; };
  window.addEventListener('keyup', release, true);
  window.addEventListener('blur', release);

  bridge.onPagesChange(() => void read());
  void read();

  return {
    element,
    titles: () => titles,
    current: () => index,
    show,
    sectionMove(mode, direction) {
      const step = sectionStep(mode, index, tabs.length, direction);
      if (step?.mode === 'pages') show(step.pageIndex);
      return step?.mode ?? null;
    },
    draw,
    focus(entering) {
      element.focus();
      if (!entering) return;
      draw();
      // The watch may have missed a change: it stops with its folder and sees no file behind a link.
      void read();
    },
    runAction(action) {
      if (!isActionOf(action, 'pages')) return;
      switch (action.kind) {
        case 'pages-select':
          // A page with nothing to walk scrolls instead, so the arrows still read it.
          if (rows.length === 0) return element.scrollBy({ top: action.direction === 'up' ? -80 : 80 });
          selected = clampIndex(selected + (action.direction === 'up' ? -1 : 1), rows.length - 1);
          return paintSelection(true);
        case 'pages-activate':
          if (activateHeld) return;
          activateHeld = true;
          return activate();
        default: return action satisfies never;
      }
    },
  };
}
