import { expect, it } from 'vitest';
import { patchRows } from './chat-strip-rows';

// As much of an element as patchRows asks of one, its text a plain string. It notes each write made to it.
class StandInElement {
  writes: string[] = [];
  private parent: StandInElement | null = null;
  constructor(private readonly attributes: Record<string, string>, public childNodes: (StandInElement | string)[]) {
    for (const child of this.children) child.parent = this;
  }
  get classList() { return this.attributes.class.split(' '); }
  get dataset() { return { key: this.attributes['data-key'] }; }
  get children() { return this.childNodes.filter((node) => typeof node !== 'string'); }
  get childElementCount() { return this.children.length; }
  get textContent(): string { return this.childNodes.map((node) => (typeof node === 'string' ? node : node.textContent)).join(''); }
  get markup(): string {
    return JSON.stringify([this.attributes, this.childNodes.map((node) => (typeof node === 'string' ? node : node.markup))]);
  }
  isEqualNode(other: StandInElement) { return this.markup === other.markup; }
  getAttributeNames() { return Object.keys(this.attributes); }
  hasAttribute(name: string) { return name in this.attributes; }
  getAttribute(name: string) { return this.attributes[name] ?? null; }
  setAttribute(name: string, value: string) { this.writes.push(name); this.attributes[name] = value; }
  removeAttribute(name: string) { this.writes.push(name); Reflect.deleteProperty(this.attributes, name); }
  replaceChildren(...nodes: (StandInElement | string)[]) { this.writes.push('children'); this.childNodes = nodes; }
  insertBefore(node: StandInElement, reference: StandInElement | null) {
    this.writes.push('insert');
    node.detach();
    this.childNodes.splice(reference ? this.childNodes.indexOf(reference) : this.childNodes.length, 0, node);
    node.parent = this;
  }
  remove() { this.writes.push('remove'); this.detach(); }
  private detach() {
    if (this.parent) this.parent.childNodes = this.parent.childNodes.filter((node) => node !== this);
    this.parent = null;
  }
}

const row = (key: string, state: string, elapsed: string) => new StandInElement({ class: `chat-task ${state}`, 'data-key': key }, [
  new StandInElement({ class: 'chat-task-name' }, [key]),
  new StandInElement({ class: 'chat-task-time' }, [elapsed]),
]);
const summaryRow = (key: string) => new StandInElement({ class: 'chat-task-summary', 'data-key': key }, ['Reads the tests']);

it('writes only what changed in the one row that changed, and keeps every row in place', () => {
  const build = row('build', 'running', '1s');
  const lint = row('lint', 'running', '1s');
  const list = new StandInElement({ class: 'chat-task-list' }, [build, lint]);
  const wanted = [row('build', 'running', '1s'), row('lint', 'done', '2s')];

  const moved = patchRows(list as unknown as HTMLElement, wanted as unknown as HTMLElement[]);

  expect(moved).toBe(false);
  expect(list.writes).toEqual([]);
  expect([build, ...build.children].flatMap((element) => element.writes)).toEqual([]);
  expect(lint.markup).toBe(row('lint', 'done', '2s').markup);
  expect([lint, ...lint.children].map((element) => element.writes)).toEqual([['class'], [], ['children']]);
});

it('takes out, puts in and moves rows, keeping the element of each row that stays', () => {
  const agent = row('agent', 'running', '1s');
  const summary = summaryRow('agent');
  const build = row('build', 'running', '1s');
  build.setAttribute('title', 'pnpm build');
  const lint = row('lint', 'running', '1s');
  const list = new StandInElement({ class: 'chat-task-list' }, [agent, summary, build, lint, row('gone', 'done', '1s')]);
  const added = row('added', 'running', '1s');
  const wanted = [row('lint', 'running', '1s'), row('agent', 'running', '1s'), summaryRow('agent'), added, row('build', 'running', '1s')];

  const moved = patchRows(list as unknown as HTMLElement, wanted as unknown as HTMLElement[]);

  expect(moved).toBe(true);
  // Found by identity: an equal copy of a kept row is -1 here.
  expect(list.children.map((child) => [lint, agent, summary, added, build].indexOf(child))).toEqual([0, 1, 2, 3, 4]);
  expect(build.hasAttribute('title')).toBe(false);
});
