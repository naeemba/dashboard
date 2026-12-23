import './pages.css';
import type { Action } from '../../shared/keys/actions';
import type { DashboardBridge } from '../../shared/app/bridge';
import type { Mode } from '../../shared/keys/modes';
import { clampIndex } from '../../shared/app/clamp-index';
import { failureText } from '../../shared/errors/failure';
import { sectionStep } from '../../shared/manager/manager-sections';
import { askText, pageAction } from '../../shared/pages/page-actions';
import { GENERAL_FILE, WELCOME_PAGE, type PageFile } from '../../shared/pages/page-files';
import type { PageLive } from '../../shared/pages/page-live';
import { checkPage, pageTitle, renderPage, type PageError } from '../../shared/pages/page-schema';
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
  // Where the section keys go from `mode`, moving between pages first (sectionStep).
  sectionMove(mode: Mode, direction: 'previous' | 'next'): Mode;
  // Draws the page again with what the app knows now; nothing changes on screen when nothing did.
  draw(): void;
  focus(entering: boolean): void;
  runAction(action: Action): void;
};

const WELCOME: PageFile = { file: GENERAL_FILE, text: WELCOME_PAGE };

// The manager's pages (docs/manager/README.md#pages): one Markdoc file each, drawn by page-schema.ts.
// The arrows walk its task items and buttons; Enter, or a click, does what one says.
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

  let pages: PageFile[] = [];
  let index = 0;
  let selected = 0;
  let rows: HTMLElement[] = [];
  let drawn = '';
  // Checked once per text, not on every draw.
  let checked: { text: string; found: PageError[] } = { text: '', found: [] };

  const shown = (): PageFile => pages[index] ?? WELCOME;

  function paintSelection(scroll: boolean): void {
    rows.forEach((row, at) => row.classList.toggle('highlighted', at === selected));
    if (scroll) rows[selected]?.scrollIntoView({ block: 'nearest' });
  }

  function drawErrors(page: PageFile): void {
    if (checked.text !== page.text) checked = { text: page.text, found: checkPage(page.text) };
    errors.hidden = checked.found.length === 0;
    errors.replaceChildren(...checked.found.map((found) => {
      const line = document.createElement('p');
      line.textContent = `${page.file}:${found.line}: ${found.message}`;
      return line;
    }));
  }

  function mountCharts(): void {
    const charts = [...body.querySelectorAll<HTMLElement>('.page-chart')];
    if (charts.length === 0) return;
    void import('./page-chart').then(({ embedChart }) => {
      for (const chart of charts) {
        embedChart(chart, JSON.parse(chart.dataset.spec ?? '{}') as object).catch((error: unknown) => {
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
      html = renderPage(page.text, options.live());
    } catch (error: unknown) {
      html = '';
      options.onError(`${page.file} not drawn: ${failureText(error)}`);
    }
    if (html === drawn) return;
    drawn = html;
    // Markdoc escapes every text and attribute, and a page's own HTML is drawn as text (page-schema.ts).
    body.innerHTML = html;
    mountCharts();
    rows = [...body.querySelectorAll<HTMLElement>('[data-action]')];
    selected = clampIndex(selected, rows.length - 1);
    paintSelection(false);
  }

  function show(at: number): void {
    const next = clampIndex(at, Math.max(pages.length, 1) - 1);
    if (next !== index) selected = 0;
    index = next;
    drawn = '';
    element.scrollTop = 0;
    draw();
    options.onChanged();
  }

  async function read(): Promise<void> {
    try {
      const file = shown().file;
      pages = await bridge.readPages();
      // The same page stays in front as others come and go.
      const kept = pages.findIndex((page) => page.file === file);
      index = kept === -1 ? clampIndex(index, Math.max(pages.length, 1) - 1) : kept;
      drawn = '';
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
        // The welcome page is in no file, and has no task item to tick.
        if (pages.length === 0) return;
        bridge.tickPage(page.file, action.line, action.checked).then((answer) => {
          if ('refused' in answer) return options.onNotice(answer.refused);
          if (action.ask !== null) options.ask(askText(action.ask, page.file));
        }, (error: unknown) => options.onError(`${page.file} not ticked: ${failureText(error)}`));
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
        const at = pages.findIndex((each) => each.file === `${target.page}.md`);
        return at === -1 ? options.onNotice(`no page ${target.page}.md in ~/.dashboard/pages`) : show(at);
      }
      case 'none': return;
    }
  }

  // A click selects the row, then does what Enter does there. A link's own click is the window's,
  // which opens it outside (app-window.ts).
  element.addEventListener('click', (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-action]') : null;
    const at = row ? rows.indexOf(row) : -1;
    if (at === -1) return;
    selected = at;
    paintSelection(false);
    activate();
  });

  bridge.onPagesChange(() => void read());
  void read();

  return {
    element,
    titles: () => (pages.length === 0 ? [pageTitle(WELCOME.file, WELCOME.text)] : pages.map((page) => pageTitle(page.file, page.text))),
    current: () => index,
    show,
    sectionMove(mode, direction) {
      const step = sectionStep(mode, index, Math.max(pages.length, 1), direction);
      if (step.mode === 'pages' && (mode !== 'pages' || step.pageIndex !== index)) show(step.pageIndex);
      return step.mode;
    },
    draw,
    focus(entering) {
      element.focus();
      if (entering) {
        drawn = '';
        draw();
      }
    },
    runAction(action) {
      if (!isActionOf(action, 'pages')) return;
      switch (action.kind) {
        case 'pages-select':
          // A page with nothing to walk scrolls instead, so the arrows still read it.
          if (rows.length === 0) return element.scrollBy({ top: action.direction === 'up' ? -80 : 80 });
          selected = clampIndex(selected + (action.direction === 'up' ? -1 : 1), rows.length - 1);
          return paintSelection(true);
        case 'pages-activate': return activate();
        default: return action satisfies never;
      }
    },
  };
}
