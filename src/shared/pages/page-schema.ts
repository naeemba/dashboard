import Markdoc, { type Config, type Node, type RenderableTreeNode, type Schema, type ValidationError } from '@markdoc/markdoc';
import { parse as parseYaml } from 'yaml';
import { safeImage } from '../app/safe-image';
import { failureText } from '../errors/failure';
import { isTaskLine } from './page-files';
import { LIVE_SOURCES, liveBlock, liveVariables, NO_LIVE, progressTag, type LiveSource, type PageLive } from './page-live';

const { Tag } = Markdoc;

// A manager page: Markdoc (Markdown plus `{% tag %}`) with the tags and nodes below and nothing else,
// so a page can hold no code (docs/manager/README.md#pages). The renderer draws it with renderPage;
// `dashboard page check` and the agent read checkPage's errors. Interactive elements carry
// `data-action`, which pages-view.ts walks with the arrows and runs with Enter.

// A GFM task item's mark, `- [ ] ` or `- [x] `, at the start of its first text.
const TASK_MARK = /^\[([ xX])\](?:\s|$)/;

// The item's own leading text: in `- - [ ] x` the mark on the line is the inner item's, not the outer's.
function leadingText(node: Node): Node | undefined {
  const [first] = node.children;
  const inline = first?.type === 'paragraph' ? first.children[0] : first;
  const text = inline?.type === 'inline' ? inline.children[0] : undefined;
  return text?.type === 'text' ? text : undefined;
}

// Null for an item that is no task: one tickLine could not rewrite gets no checkbox.
function taskChecked(node: Node, config: Config): boolean | null {
  if (!(config.variables?.taskLines as ReadonlySet<number>).has(node.lines[0])) return null;
  const content = leadingText(node)?.attributes.content;
  const mark = typeof content === 'string' ? TASK_MARK.exec(content) : null;
  return mark === null ? null : mark[1] !== ' ';
}

// The transformed item's first string, without its `[ ] `.
function withoutMark(children: RenderableTreeNode[]): RenderableTreeNode[] {
  const [first, ...rest] = children;
  if (typeof first === 'string') return [first.replace(TASK_MARK, ''), ...rest];
  if (Markdoc.Tag.isTag(first)) return [new Tag(first.name, first.attributes, withoutMark(first.children)), ...rest];
  return children;
}

const error = (id: string, message: string): ValidationError => ({ id, level: 'error', message });

export type OpenTarget = { project: string } | { page: string } | { url: string };

// What `open=` names: an open project, another page, or an address outside; null for anything else.
export function openTarget(open: string): OpenTarget | null {
  if (open.startsWith('project:') && open.length > 'project:'.length) return { project: open.slice('project:'.length) };
  if (open.startsWith('page:') && open.length > 'page:'.length) return { page: open.slice('page:'.length) };
  return /^https?:\/\/\S+$/.test(open) ? { url: open } : null;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function actionButton(label: RenderableTreeNode[], attributes: Record<string, string>): RenderableTreeNode {
  return new Tag('button', { type: 'button', class: 'base-button page-button', ...attributes }, label);
}

const item: Schema = {
  attributes: { ask: { type: String } },
  validate(node, config) {
    return node.attributes.ask !== undefined && taskChecked(node, config) === null
      ? [error('ask-not-task', 'ask= goes on a task item: start the item with [ ] or [x]')]
      : [];
  },
  transform(node, config) {
    const children = node.transformChildren(config);
    const checked = taskChecked(node, config);
    if (checked === null) return new Tag('li', {}, children);
    const ask = node.attributes.ask as string | undefined;
    return new Tag('li', {
      class: checked ? 'page-task checked' : 'page-task',
      'data-action': 'tick',
      // Zero-based, as Markdoc counts: the line the tick rewrites (tickLine).
      'data-line': String(node.lines[0]),
      'data-checked': String(checked),
      ...(ask === undefined ? {} : { 'data-ask': ask }),
    }, [new Tag('span', { class: 'page-box' }, [checked ? '☑' : '☐']), ...withoutMark(children)]);
  },
};

const fence: Schema = {
  attributes: { content: { type: String }, language: { type: String }, process: { type: Boolean, render: false, default: true } },
  validate(node) {
    if (node.attributes.language !== 'vega-lite') return [];
    try {
      const spec: unknown = JSON.parse(String(node.attributes.content));
      return typeof spec === 'object' && spec !== null && !Array.isArray(spec)
        ? []
        : [error('chart-not-object', 'a vega-lite chart is one JSON object')];
    } catch (thrown: unknown) {
      return [error('chart-not-json', `the vega-lite chart is not JSON: ${failureText(thrown)}`)];
    }
  },
  transform(node) {
    const content = String(node.attributes.content);
    if (node.attributes.language === 'vega-lite') return new Tag('div', { class: 'page-chart', 'data-spec': content }, []);
    return new Tag('pre', { 'data-language': String(node.attributes.language ?? '') }, [new Tag('code', {}, [content])]);
  },
};

// The parser percent-encodes a link's address, and a page's or project's name is not one: `my%20plan` is
// no file. A malformed `%` stays as it is.
function linkTarget(href: string): string {
  if (!/^(?:page|project):/.test(href)) return href;
  try {
    return decodeURIComponent(href);
  } catch {
    return href;
  }
}

// A link is a row like a button is, with the same targets, so the arrows reach it and Enter opens it.
const link: Schema = {
  ...Markdoc.nodes.link,
  validate(node) {
    const { href } = node.attributes;
    return typeof href === 'string' && openTarget(href) === null
      ? [error('link-open', 'a link goes to an https:// address, page:<name> or project:<name>')]
      : [];
  },
  transform(node, config) {
    const attributes = node.transformAttributes(config);
    return new Tag('a', { ...attributes, 'data-action': 'open', 'data-open': linkTarget(String(attributes.href)) }, node.transformChildren(config));
  },
};

// The window loads no image from outside, so any but an inline one would be drawn broken.
const image: Schema = {
  ...Markdoc.nodes.image,
  validate(node) {
    const { src } = node.attributes;
    return typeof src === 'string' && safeImage(src) === null
      ? [error('image-inline', 'an image is inline, data:image/png;base64,... (or jpeg, gif, webp): no address or file is loaded')]
      : [];
  },
};

// An image or link, inline or by reference, whose address the parser refuses never becomes a node: its
// source stays in the text, a whole base64 string with it.
const REFUSED_ADDRESS = /\](?:\(|:)\s*<?(?:file|data|javascript|vbscript):\S/i;

const text: Schema = {
  ...Markdoc.nodes.text,
  validate(node, config) {
    // A fence holds its code as text too, inside a tag when the code shows one.
    if (config.validation?.parents?.some((parent) => parent.type === 'fence')) return [];
    return REFUSED_ADDRESS.test(String(node.attributes.content))
      ? [error('address-refused', 'this address is drawn as text: an image is inline png, jpeg, gif or webp, and a file cannot be shown or linked')]
      : [];
  },
};

const progress: Schema = {
  selfClosing: true,
  attributes: { value: { type: Number, required: true }, max: { type: Number, default: 100 }, label: { type: String, default: '' } },
  transform(node, config) {
    const { value, max, label } = node.transformAttributes(config);
    return progressTag(String(label), value, max);
  },
};

const stat: Schema = {
  selfClosing: true,
  attributes: { label: { type: String, required: true }, value: { type: [String, Number], required: true } },
  transform(node, config) {
    const { label, value } = node.transformAttributes(config);
    return new Tag('div', { class: 'page-stat' }, [
      new Tag('span', { class: 'page-stat-value' }, [String(value ?? '…')]),
      new Tag('span', { class: 'page-stat-label' }, [String(label)]),
    ]);
  },
};

const callout: Schema = {
  attributes: { type: { type: String, default: 'note', matches: ['note', 'tip', 'warning', 'danger'] } },
  transform(node, config) {
    const { type } = node.transformAttributes(config);
    return new Tag('div', { class: `page-callout page-callout-${type}` }, node.transformChildren(config));
  },
};

const button: Schema = {
  attributes: { ask: { type: String }, open: { type: String } },
  validate(node) {
    const { ask, open } = node.attributes;
    if ((ask === undefined) === (open === undefined)) return [error('button-one-action', 'a button takes ask= or open=, one of the two')];
    if (open !== undefined && openTarget(String(open)) === null) {
      return [error('button-open', 'open= is project:<name>, page:<name> or an https:// address')];
    }
    return [];
  },
  transform(node, config) {
    const { ask, open } = node.transformAttributes(config);
    return actionButton(node.transformChildren(config), ask === undefined
      ? { 'data-action': 'open', 'data-open': String(open) }
      : { 'data-action': 'ask', 'data-ask': String(ask) });
  },
};

// Nothing before its date; from then, a banner whose button asks the agent.
const reminder: Schema = {
  attributes: { date: { type: String, required: true }, ask: { type: String, required: true } },
  validate(node) {
    return DATE.test(String(node.attributes.date)) ? [] : [error('reminder-date', 'date= is YYYY-MM-DD')];
  },
  transform(node, config) {
    const { date, ask } = node.transformAttributes(config);
    if (String(config.variables?.today ?? '') < String(date)) return null;
    return new Tag('div', { class: 'page-reminder' }, [
      new Tag('div', { class: 'page-reminder-body' }, node.transformChildren(config)),
      actionButton(['Ask'], { 'data-action': 'ask', 'data-ask': String(ask) }),
    ]);
  },
};

const liveTag: Schema = {
  selfClosing: true,
  attributes: {
    source: { type: String, required: true, matches: [...LIVE_SOURCES] },
    name: { type: String },
    project: { type: String },
  },
  validate(node) {
    return node.attributes.source === 'milestone' && node.attributes.name === undefined
      ? [error('live-milestone-name', 'a live milestone names it: name="v2.85"')]
      : [];
  },
  transform(node, config) {
    const { source, name, project } = node.transformAttributes(config);
    return liveBlock(config.variables?.live as PageLive, source as LiveSource, name as string | undefined, project as string | undefined);
  },
};

const TAGS = { progress, stat, callout, button, reminder, live: liveTag };
export const PAGE_TAGS = Object.keys(TAGS);

function firstLiveMilestone(ast: Node): Node | undefined {
  for (const node of ast.walk()) if (node.type === 'tag' && node.tag === 'live' && node.attributes.source === 'milestone') return node;
  return undefined;
}

function pageConfig(live: PageLive, { tree, taskLines }: Page): Config {
  const milestoneTag = firstLiveMilestone(tree);
  const milestone = milestoneTag
    ? live.milestone(String(milestoneTag.attributes.name ?? ''), milestoneTag.attributes.project as string | undefined)
    : null;
  return {
    nodes: { item, fence, link, image, text },
    tags: TAGS,
    variables: { ...liveVariables(live, milestone), live, taskLines },
  };
}

// Markdoc's errors, one-based lines as an editor counts them.
export type PageError = { line: number; message: string };

// A page parsed once per text: its title, its errors and each draw read the same one. `taskLines` are
// the zero-based lines tickLine can rewrite.
export type Page = { tree: Node; taskLines: ReadonlySet<number> };

export const parsePage = (text: string): Page => ({
  tree: Markdoc.parse(text),
  taskLines: new Set(text.split('\n').flatMap((line, at) => (isTaskLine(line) ? [at] : []))),
});

export function checkPage(page: Page): PageError[] {
  return Markdoc.validate(page.tree, pageConfig(NO_LIVE, page)).map((found) => ({
    line: (found.lines[0] ?? 0) + 1,
    message: found.error.message,
  }));
}

// The page as HTML: Markdoc escapes every text and attribute, and renders no HTML a page holds.
export function renderPage(page: Page, live: PageLive): string {
  return Markdoc.renderers.html(Markdoc.transform(page.tree, pageConfig(live, page)));
}

// The failsafe schema reads every value as the text it was typed, so `title: 2.80` is not 2.8.
function frontmatterTitle(frontmatter: unknown): string {
  if (typeof frontmatter !== 'string') return '';
  try {
    const title: unknown = (parseYaml(frontmatter, { schema: 'failsafe', logLevel: 'error' }) as { title?: unknown } | null)?.title;
    return typeof title === 'string' ? title.trim() : '';
  } catch {
    return '';
  }
}

// The tab's name: the frontmatter's `title:`, else the file name with its first letter raised.
export function pageTitle(file: string, page: Page): string {
  const name = file.replace(/\.md$/, '');
  return frontmatterTitle(page.tree.attributes.frontmatter) || name.charAt(0).toUpperCase() + name.slice(1);
}
