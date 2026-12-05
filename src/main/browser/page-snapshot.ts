import { oneLine } from './page-reader';

// `browser snapshot`: the page's accessibility tree trimmed to what can be clicked or typed in, each
// with a short ref (e1, e2) that click, type and press name it by. Made from Chromium's own tree
// (Accessibility.getFullAXTree), whose roles and names are what a screen reader would say. The tree
// already holds what open and closed shadow roots render, and only a modal <dialog>'s content while
// one is open; an iframe's page is not in it.

// The fields of a DevTools AXNode read here; everything else it carries is left.
type AXValue = { value?: unknown };
export type AXNode = {
  nodeId?: string;
  childIds?: string[];
  ignored?: boolean;
  role?: AXValue;
  name?: AXValue;
  value?: AXValue;
  properties?: { name: string; value: AXValue }[];
  backendDOMNodeId?: number;
};

const INTERACTIVE = new Set([
  'button', 'link', 'textbox', 'searchbox', 'checkbox', 'radio', 'combobox', 'listbox', 'option', 'menuitem',
  'menuitemcheckbox', 'menuitemradio', 'tab', 'switch', 'slider', 'spinbutton', 'treeitem',
]);

// What a page makes clickable by hand, a date picker's day as a span with a tabindex and a label:
// listed when the page lets it take focus and names it.
const FOCUSABLE_NAMED = new Set(['generic', 'gridcell']);

// A named container that is a section of its own: a fieldset (a group, named by its legend), a
// dialog, a region, a form. Inside one, a control's section is the nearest heading before it there,
// else the container's name.
const SECTIONS = new Set(['group', 'radiogroup', 'region', 'dialog', 'alertdialog', 'form']);

// The states worth a word beside the name, as the tree says them.
const STATES = ['required', 'invalid', 'checked', 'selected', 'expanded', 'disabled', 'focused'];

// What a required field holds when nothing was put in it: a box with no text, a box left unticked.
const TYPED_IN = new Set(['textbox', 'searchbox', 'combobox', 'spinbutton']);
const TICKED = new Set(['checkbox', 'switch']);

// A long page has hundreds of links; past this many the snapshot says how many it left out.
export const SNAPSHOT_LIMIT = 300;
const NAME_LIMIT = 80;

const text = (value: AXValue | undefined): string => (typeof value?.value === 'string' ? oneLine(value.value) : '');
const propertyOf = (node: AXNode, name: string): unknown => node.properties?.find((property) => property.name === name)?.value.value;
const isOn = (value: unknown): boolean => value !== undefined && value !== false && value !== 'false';

function cut(name: string): string {
  return name.length <= NAME_LIMIT ? name : `${name.slice(0, NAME_LIMIT - 1).trimEnd()}…`;
}

type Snapshot = { text: string; refs: Map<string, number> };
type Placed = { node: AXNode; section: string };

// An <input type=file> in the DOM, by its node and the name or id it carries. The tree calls a shown
// one a button "Choose File", and leaves out one the page hides behind its own button (a dropzone's
// `display: none`), so each is listed as role `file`, hidden or not, for `upload` to name.
export type FileInputNode = { node: number; name: string };

// The nodes in the page's order, each with its section. The protocol lists the tree breadth first,
// so the order is the tree's, walked from each root; a node it names no parent for is a root.
function inPageOrder(nodes: readonly AXNode[]): Placed[] {
  const byId = new Map(nodes.flatMap((node) => (node.nodeId === undefined ? [] : [[node.nodeId, node] as const])));
  const children = new Set(nodes.flatMap((node) => node.childIds ?? []));
  const placed: Placed[] = [];
  // Answers the section for what comes after the node: a heading's name past the heading, the one
  // before it past a section's container.
  const visit = (node: AXNode, section: string): string => {
    const role = node.ignored === true ? '' : text(node.role);
    const name = text(node.name);
    const heading = role === 'heading' && name !== '';
    const container = SECTIONS.has(role) && name !== '';
    placed.push({ node, section });
    let inner = heading || container ? name : section;
    for (const child of node.childIds ?? []) {
      const found = byId.get(child);
      if (found !== undefined) inner = visit(found, inner);
    }
    if (heading) return name;
    return container ? section : inner;
  };
  let section = '';
  for (const root of nodes.filter((node) => node.nodeId === undefined || !children.has(node.nodeId))) section = visit(root, section);
  return placed;
}

const listable = (node: AXNode, role: string): boolean =>
  INTERACTIVE.has(role) || (FOCUSABLE_NAMED.has(role) && text(node.name) !== '' && isOn(propertyOf(node, 'focusable')));

// A required field with nothing in it yet, which the snapshot's last line names.
function stillEmpty(node: AXNode, role: string): boolean {
  if (!isOn(propertyOf(node, 'required'))) return false;
  if (TICKED.has(role)) return !isOn(propertyOf(node, 'checked'));
  return TYPED_IN.has(role) && text(node.value) === '';
}

export function snapshotOf(id: number, nodes: readonly AXNode[], fileInputs: readonly FileInputNode[] = []): Snapshot {
  const lines: string[] = [];
  const refs = new Map<string, number>();
  const empty: string[] = [];
  const files = new Map(fileInputs.map((input) => [input.node, input.name]));
  const shown = new Set(nodes.flatMap((node) => (node.ignored === true ? [] : [node.backendDOMNodeId])));
  const hiddenFiles = fileInputs.filter((input) => !shown.has(input.node));
  const listed = [...inPageOrder(nodes), ...hiddenFiles.map((input): Placed => ({ node: { backendDOMNodeId: input.node }, section: '' }))];
  let left = 0;
  let shownSection = '';
  for (const { node, section } of listed) {
    const file = node.backendDOMNodeId === undefined ? undefined : files.get(node.backendDOMNodeId);
    const role = file === undefined ? text(node.role) : 'file';
    if (node.ignored === true || node.backendDOMNodeId === undefined || (file === undefined && !listable(node, role))) continue;
    const unfilled = stillEmpty(node, role);
    // A file input and a required field still empty are let through past the limit: a page has a
    // handful, `upload` has no other way to name one, and the last line names the other.
    if (refs.size >= SNAPSHOT_LIMIT && file === undefined && !unfilled) {
      left++;
      continue;
    }
    if (section !== shownSection) lines.push(section === '' ? 'outside any section:' : `in ${JSON.stringify(cut(section))}:`);
    shownSection = section;
    const ref = `e${refs.size + 1}`;
    refs.set(ref, node.backendDOMNodeId);
    const name = JSON.stringify(cut(text(node.name) || (file ?? '')));
    if (unfilled) empty.push(`${ref} ${name}`);
    const value = text(node.value);
    const states = (node.properties ?? [])
      .filter((property) => STATES.includes(property.name) && isOn(property.value.value))
      .map((property) => (property.value.value === 'mixed' ? `${property.name}=mixed` : property.name));
    lines.push([ref, role, name, value === '' ? '' : `= ${JSON.stringify(cut(value))}`, ...states].filter((part) => part !== '').join(' '));
  }
  if (lines.length === 0) return { text: `tab ${id} has nothing to click or type in`, refs };
  const more = left === 0 ? [] : [`… ${left} more past the first ${SNAPSHOT_LIMIT}; \`browser read\` for the text`];
  const emptyLine = empty.length === 0 ? [] : [`required fields still empty: ${empty.join(', ')}`];
  return { text: [`tab ${id}: ${refs.size} elements`, ...lines, ...more, ...emptyLine].join('\n'), refs };
}
