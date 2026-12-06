import type { PageNode } from '../actions/browser/browser-ports';
import { oneLine } from './page-reader';

// `browser snapshot`: the page's accessibility tree trimmed to what can be clicked or typed in, each
// with a short ref (e1, e2) that click, type and press name it by. Made from Chromium's own tree
// (Accessibility.getFullAXTree), whose roles and names are what a screen reader would say. The tree
// already holds what open and closed shadow roots render, and only a modal <dialog>'s content while
// one is open; an iframe's page is not in it, so each frame's tree is asked for on its own
// (page-frames.ts) and listed after the page's, under its name, f1, f2, for `eval --frame`.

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

// What a required field holds when nothing was put in it: a box with no text, a box left unticked,
// a radio group with none picked, a dropdown still on its first option or one the tree calls invalid.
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

type Snapshot = { text: string; refs: Map<string, PageNode> };
// A section of null is one not known: a file input the page hides is in the DOM but not the tree.
// A group is the nearest group or radiogroup the node is in, whose name a radio is said by.
type Placed = { node: AXNode; section: string | null; group?: AXNode; parent?: AXNode };
type InFrame = Placed & { frame: SnapshotFrame; byId: ReadonlyMap<string, AXNode>; files: ReadonlyMap<number, string> };

// An <input type=file> in the DOM, by its node and the name or id it carries. The tree calls a shown
// one a button "Choose File", and leaves out one the page hides behind its own button (a dropzone's
// `display: none`), so each is listed as role `file`, hidden or not, for `upload` to name.
export type FileInputNode = { node: number; name: string };

// One frame of the page: its name ('' the page itself), the protocol session its nodes are in, its
// tree, and its DOM's file inputs and radio groups (browser-page.ts), keyed apart from every other
// session's, whose node ids may be the same numbers.
export type SnapshotFrame = {
  name: string;
  session: string;
  url: string;
  nodes: readonly AXNode[];
  fileInputs: readonly FileInputNode[];
  radioGroups: ReadonlyMap<number, string>;
};

// What a radio's answer is shared across: its group in the DOM (its form, or else its document or
// shadow root, and its name), which a fieldset or a radiogroup need not wrap; a radio the DOM walk
// did not key, an ARIA one, by its group in the tree, else its parent there.
const radioKeyOf = ({ node, group, parent, frame }: InFrame): unknown =>
  (node.backendDOMNodeId === undefined ? undefined : frame.radioGroups.get(node.backendDOMNodeId)) ?? group ?? parent;

const byIdOf = (nodes: readonly AXNode[]): Map<string, AXNode> =>
  new Map(nodes.flatMap((node) => (node.nodeId === undefined ? [] : [[node.nodeId, node] as const])));

// The nodes in the page's order, each with its section. The protocol lists the tree breadth first,
// so the order is the tree's, walked from each root; a node it names no parent for is a root.
function inPageOrder(nodes: readonly AXNode[], byId: ReadonlyMap<string, AXNode>): Placed[] {
  const children = new Set(nodes.flatMap((node) => node.childIds ?? []));
  const placed: Placed[] = [];
  // Answers the section for what comes after the node: a heading's name past the heading, the one
  // before it past a section's container.
  const visit = (node: AXNode, section: string, group: AXNode | undefined, parent: AXNode | undefined): string => {
    const role = node.ignored === true ? '' : text(node.role);
    const name = text(node.name);
    const heading = role === 'heading' && name !== '';
    const container = SECTIONS.has(role) && name !== '';
    placed.push({ node, section, group, parent });
    const innerGroup = role === 'group' || role === 'radiogroup' ? node : group;
    let inner = heading || container ? name : section;
    for (const child of node.childIds ?? []) {
      const found = byId.get(child);
      if (found !== undefined) inner = visit(found, inner, innerGroup, node);
    }
    if (heading) return name;
    return container ? section : inner;
  };
  let section = '';
  for (const root of nodes.filter((node) => node.nodeId === undefined || !children.has(node.nodeId))) section = visit(root, section, undefined, undefined);
  return placed;
}

const listable = (node: AXNode, role: string): boolean =>
  INTERACTIVE.has(role) || (FOCUSABLE_NAMED.has(role) && text(node.name) !== '' && isOn(propertyOf(node, 'focusable')));

const isChecked = (node: AXNode): boolean => isOn(propertyOf(node, 'checked'));

// The name of a <select>'s first option, which a placeholder ("Select an option") is.
function firstOptionName(node: AXNode, byId: ReadonlyMap<string, AXNode>): string | undefined {
  for (const child of node.childIds ?? []) {
    const found = byId.get(child);
    if (found === undefined) continue;
    if (['option', 'MenuListOption'].includes(text(found.role))) return text(found.name);
    const below = firstOptionName(found, byId);
    if (below !== undefined) return below;
  }
  return undefined;
}

// A required field with nothing in it yet, which the snapshot's last line names. A radio is empty
// when no radio in its group is picked. A dropdown on its first option counts as empty even when
// that option is a real answer: naming a filled one costs a look, missing an empty one a bad form.
function stillEmpty(node: AXNode, role: string, answered: boolean, byId: ReadonlyMap<string, AXNode>): boolean {
  if (!isOn(propertyOf(node, 'required'))) return false;
  if (TICKED.has(role)) return !isChecked(node);
  if (role === 'radio') return !answered;
  if (!TYPED_IN.has(role)) return false;
  const value = text(node.value);
  if (value === '') return true;
  return role === 'combobox' && (isOn(propertyOf(node, 'invalid')) || value === firstOptionName(node, byId));
}

// Each frame's nodes in page order, then the file inputs its page hides.
function placedIn(frame: SnapshotFrame): InFrame[] {
  const byId = byIdOf(frame.nodes);
  const shown = new Set(frame.nodes.flatMap((node) => (node.ignored === true ? [] : [node.backendDOMNodeId])));
  const hidden = frame.fileInputs.filter((input) => !shown.has(input.node)).map((input): Placed => ({ node: { backendDOMNodeId: input.node }, section: null }));
  const files = new Map(frame.fileInputs.map((input) => [input.node, input.name]));
  return [...inPageOrder(frame.nodes, byId), ...hidden].map((placed) => ({ ...placed, frame, byId, files }));
}

export function snapshotOf(id: number, frames: readonly SnapshotFrame[]): Snapshot {
  const lines: string[] = [];
  const refs = new Map<string, PageNode>();
  const empty: string[] = [];
  const listed = frames.flatMap(placedIn);
  const answered = new Set(listed.flatMap((placed) => (text(placed.node.role) === 'radio' && isChecked(placed.node) ? [radioKeyOf(placed)] : [])));
  // A radio group is named once on the last line, by its first radio's ref and the group's name.
  const namedGroups = new Set<unknown>();
  // Each frame has its own limit: frames are listed last, and a long host page would push an
  // embedded form's fields out past a shared one.
  const listedIn = new Map<string, number>();
  let left = 0;
  let shownSection: string | null = '';
  let shownFrame = '';
  for (const placed of listed) {
    const { node, section, group, frame, byId, files } = placed;
    const file = node.backendDOMNodeId === undefined ? undefined : files.get(node.backendDOMNodeId);
    const role = file === undefined ? text(node.role) : 'file';
    if (node.ignored === true || node.backendDOMNodeId === undefined || (file === undefined && !listable(node, role))) continue;
    const radioKey = role === 'radio' ? radioKeyOf(placed) : undefined;
    const unfilled = stillEmpty(node, role, answered.has(radioKey), byId) && !(role === 'radio' && namedGroups.has(radioKey));
    // A file input and a required field still empty are let through past the limit: a page has a
    // handful, `upload` has no other way to name one, and the last line names the other.
    const count = listedIn.get(frame.name) ?? 0;
    if (count >= SNAPSHOT_LIMIT && file === undefined && !unfilled) {
      left++;
      continue;
    }
    listedIn.set(frame.name, count + 1);
    if (frame.name !== shownFrame) {
      lines.push(`in frame ${frame.name}:`);
      shownFrame = frame.name;
      shownSection = '';
    }
    if (section !== shownSection) {
      lines.push(section === null ? 'file inputs the page hides:' : section === '' ? 'outside any section:' : `in ${JSON.stringify(cut(section))}:`);
    }
    shownSection = section;
    const ref = `e${refs.size + 1}`;
    refs.set(ref, { session: frame.session, node: node.backendDOMNodeId });
    const name = JSON.stringify(cut(text(node.name) || (file ?? '')));
    if (unfilled && role === 'radio') namedGroups.add(radioKey);
    if (unfilled) empty.push(`${ref} ${role === 'radio' ? JSON.stringify(cut(text(group?.name) || text(node.name))) : name}`);
    const value = text(node.value);
    const states = (node.properties ?? [])
      .filter((property) => STATES.includes(property.name) && isOn(property.value.value))
      .map((property) => (property.value.value === 'mixed' ? `${property.name}=mixed` : property.name));
    lines.push([ref, role, name, value === '' ? '' : `= ${JSON.stringify(cut(value))}`, ...states].filter((part) => part !== '').join(' '));
  }
  // Every frame, listed or not, for `eval --frame`: a frame of text alone has nothing to list.
  const inner = frames.filter((frame) => frame.name !== '');
  const framesLine = inner.length === 0 ? [] : [`frames: ${inner.map((frame) => `${frame.name} ${JSON.stringify(cut(frame.url))}`).join(', ')}`];
  if (lines.length === 0) return { text: [`tab ${id} has nothing to click or type in`, ...framesLine].join('\n'), refs };
  const more = left === 0 ? [] : [`… ${left} more past the first ${SNAPSHOT_LIMIT} of the page or a frame; \`browser read\` for the text`];
  const emptyLine = empty.length === 0 ? [] : [`required fields still empty: ${empty.join(', ')}`];
  return { text: [`tab ${id}: ${refs.size} elements`, ...framesLine, ...lines, ...more, ...emptyLine].join('\n'), refs };
}
