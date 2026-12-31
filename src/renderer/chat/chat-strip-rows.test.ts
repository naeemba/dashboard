import { expect, it } from 'vitest';
import { patchRows } from './chat-strip-rows';

// As much of an element as patchRows asks of one, its text a plain string. It notes each write made to it.
class StandInElement {
  writes: string[] = [];
  constructor(private readonly attributes: Record<string, string>, public childNodes: (StandInElement | string)[]) {}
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
  insertBefore() { this.writes.push('insert'); }
  remove() { this.writes.push('remove'); }
}

const row = (key: string, state: string, elapsed: string) => new StandInElement({ class: `chat-task ${state}`, 'data-key': key }, [
  new StandInElement({ class: 'chat-task-name' }, [key]),
  new StandInElement({ class: 'chat-task-time' }, [elapsed]),
]);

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
