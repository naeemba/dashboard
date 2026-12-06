import { describe, expect, it } from 'vitest';
import { newRefs, refOf, repointRefs, SNAPSHOT_LIMIT, snapshotText, viewOf, type AXNode, type FileInputNode, type SnapshotFrame } from './page-snapshot';

const node = (role: string, name: string, backendDOMNodeId: number, more: Partial<AXNode> = {}): AXNode => ({
  role: { value: role }, name: { value: name }, backendDOMNodeId, ...more,
});

// The page itself, its nodes in the page's own session.
const onePage = (nodes: AXNode[], fileInputs: FileInputNode[] = [], radioGroups = new Map<number, string>()): SnapshotFrame =>
  ({ name: '', session: '', url: 'https://acme.example/jobs/1', nodes, fileInputs, radioGroups });
const inPage = (node: number) => ({ session: '', node });

// A whole snapshot of a tab with no refs handed out yet, as browser-page.ts makes one.
function snapshotOf(id: number, frames: readonly SnapshotFrame[]) {
  const refs = newRefs();
  return { text: snapshotText(id, viewOf(frames).listed, refs, frames, null), refs: refs.byRef };
}

describe('snapshotOf', () => {
  it('keeps only what can be clicked or typed in, each with a ref to its node', () => {
    const made = snapshotOf(2, [onePage([
      node('RootWebArea', 'Example', 1),
      node('heading', 'Sign in', 2),
      node('textbox', 'Email', 3, { value: { value: 'me@example.com' }, properties: [{ name: 'focused', value: { value: true } }] }),
      node('checkbox', 'Remember me', 4, { properties: [{ name: 'checked', value: { value: 'false' } }] }),
      node('button', 'Sign  in', 5, { properties: [{ name: 'disabled', value: { value: true } }] }),
      node('link', 'Hidden', 6, { ignored: true }),
      { role: { value: 'button' }, name: { value: 'No node' } },
    ])]);
    expect(made.text.split('\n')).toEqual([
      'tab 2: 3 elements',
      'in "Sign in":',
      'e1 textbox "Email" = "me@example.com" focused',
      'e2 checkbox "Remember me"',
      'e3 button "Sign in" disabled',
    ]);
    expect([...made.refs]).toEqual([['e1', inPage(3)], ['e2', inPage(4)], ['e3', inPage(5)]]);
  });

  it('leaves focus out of what a change is told by, wherever the tree lists it', () => {
    const [field] = viewOf([onePage([node('textbox', 'Title', 1, { properties: [{ name: 'focused', value: { value: true } }, { name: 'required', value: { value: true } }] })])]).listed;
    expect(field).toMatchObject({ said: 'textbox "Title" focused required', compared: 'textbox "Title" required' });
  });

  it('cuts a long name, and says how many it left past the limit', () => {
    const many = Array.from({ length: SNAPSHOT_LIMIT + 2 }, (_, place) => node('link', 'x'.repeat(100), place + 1));
    const lines = snapshotOf(1, [onePage(many)]).text.split('\n');
    expect(lines[1]).toBe(`e1 link "${'x'.repeat(79)}…"`);
    expect(lines.at(-1)).toBe(`… 2 more past the first ${SNAPSHOT_LIMIT} of the page or a frame; \`browser read\` for the text`);
  });

  it('lists each file input as a file, the one the tree shows and the one the page hides', () => {
    const made = snapshotOf(2, [onePage([
      node('button', 'Choose File', 3),
      node('button', 'Upload resume', 4),
      node('button', '', 5, { ignored: true }),
    ], [{ node: 3, name: 'cover' }, { node: 5, name: 'resume' }])]);
    expect(made.text.split('\n')).toEqual([
      'tab 2: 3 elements',
      'e1 file "Choose File"',
      'e2 button "Upload resume"',
      'file inputs the page hides:',
      'e3 file "resume"',
    ]);
    expect([...made.refs]).toEqual([['e1', inPage(3)], ['e2', inPage(4)], ['e3', inPage(5)]]);
  });

  it('lists a file input past the limit', () => {
    const many = Array.from({ length: SNAPSHOT_LIMIT + 1 }, (_, place) => node('button', 'b', place + 1));
    const lines = snapshotOf(1, [onePage(many, [{ node: 9999, name: 'resume' }])]).text.split('\n');
    expect(lines.slice(-2)).toEqual([`e${SNAPSHOT_LIMIT + 1} file "resume"`, `… 1 more past the first ${SNAPSHOT_LIMIT} of the page or a frame; \`browser read\` for the text`]);
  });

  it('walks the tree in the page\'s order, giving each control the heading before it or the named group it is in', () => {
    // The protocol lists breadth first: both headings come before either button.
    const tree = (nodeId: string, role: string, name: string, childIds: string[] = [], backendDOMNodeId = Number(nodeId)): AXNode =>
      ({ nodeId, childIds, ...node(role, name, backendDOMNodeId) });
    const made = snapshotOf(2, [onePage([
      tree('1', 'RootWebArea', '', ['2', '3', '4', '5', '6', '12']),
      tree('2', 'heading', 'Experience', ['20']),
      tree('3', 'generic', '', ['7']),
      tree('4', 'heading', 'Education'),
      tree('5', 'generic', '', ['8']),
      tree('6', 'group', 'Contact', ['11', '9', '10']),
      tree('12', 'button', 'Save'),
      tree('20', 'link', 'Experience help'),
      tree('7', 'button', 'Add'),
      tree('8', 'button', 'Add'),
      tree('9', 'heading', 'Phone'),
      tree('10', 'textbox', 'Number'),
      tree('11', 'textbox', 'Area'),
    ])]);
    expect(made.text.split('\n')).toEqual([
      'tab 2: 6 elements',
      'in "Experience":',
      'e1 link "Experience help"',
      'e2 button "Add"',
      'in "Education":',
      'e3 button "Add"',
      'in "Contact":',
      'e4 textbox "Area"',
      'in "Phone":',
      'e5 textbox "Number"',
      'in "Education":',
      'e6 button "Save"',
    ]);
  });

  it('marks required and invalid, and ends naming the required fields still empty', () => {
    const on = (...names: string[]) => ({ properties: names.map((name) => ({ name, value: { value: name === 'invalid' ? 'true' : true } })) });
    const made = snapshotOf(2, [onePage([
      node('textbox', 'Email', 1, on('required')),
      node('textbox', 'Phone', 2, { ...on('required', 'invalid'), value: { value: '12' } }),
      node('checkbox', 'Terms', 3, on('required')),
      node('checkbox', 'News', 4, on('required', 'checked')),
      node('combobox', 'Country', 5, { properties: [{ name: 'required', value: { value: false } }, { name: 'invalid', value: { value: 'false' } }] }),
    ])]);
    expect(made.text.split('\n')).toEqual([
      'tab 2: 5 elements',
      'e1 textbox "Email" required',
      'e2 textbox "Phone" = "12" required invalid',
      'e3 checkbox "Terms" required',
      'e4 checkbox "News" required checked',
      'e5 combobox "Country"',
      'required fields still empty: e1 "Email", e3 "Terms"',
    ]);
  });

  const tree = (nodeId: string, role: string, name: string, more: Partial<AXNode> = {}): AXNode =>
    ({ nodeId, ...node(role, name, Number(nodeId)), ...more });
  const required = { name: 'required', value: { value: true } };
  const checked = { name: 'checked', value: { value: true } };

  it('names a required radio group with none picked once, by its name, and a dropdown still on its placeholder', () => {
    const made = snapshotOf(2, [onePage([
      tree('1', 'RootWebArea', '', { childIds: ['2', '5', '8', '11', '14'] }),
      tree('2', 'radiogroup', 'Authorized to work?', { childIds: ['3', '4'] }),
      tree('3', 'radio', 'Yes', { properties: [required] }),
      tree('4', 'radio', 'No', { properties: [required] }),
      tree('5', 'group', 'Relocate?', { childIds: ['6', '7'] }),
      tree('6', 'radio', 'Yes', { properties: [required] }),
      tree('7', 'radio', 'No', { properties: [required, checked] }),
      tree('8', 'combobox', 'Degree', { value: { value: 'Select an option' }, properties: [required], childIds: ['9'] }),
      tree('9', 'MenuListPopup', '', { childIds: ['10'] }),
      tree('10', 'MenuListOption', 'Select an option'),
      tree('11', 'combobox', 'Years', { value: { value: '3' }, properties: [required], childIds: ['12'] }),
      tree('12', 'MenuListPopup', '', { childIds: ['13'] }),
      tree('13', 'MenuListOption', 'Select an option'),
      tree('14', 'combobox', 'Visa', { value: { value: 'Choose' }, properties: [required, { name: 'invalid', value: { value: 'true' } }] }),
    ])]);
    expect(made.text.split('\n').at(-1)).toBe('required fields still empty: e1 "Authorized to work?", e5 "Degree", e7 "Visa"');
  });

  it('keeps apart radio questions no group wraps, by their DOM group, else their parent in the tree', () => {
    const nodes = [
      tree('1', 'group', 'Questions', { childIds: ['2', '5'] }),
      tree('2', 'generic', '', { childIds: ['3', '4'] }),
      tree('3', 'radio', 'Yes', { properties: [required, checked] }),
      tree('4', 'radio', 'No', { properties: [required] }),
      tree('5', 'generic', '', { childIds: ['6', '7'] }),
      tree('6', 'radio', 'Yes', { properties: [required] }),
      tree('7', 'radio', 'No', { properties: [required] }),
    ];
    // Every radio sits in the one fieldset: only the DOM tells the two questions apart.
    const keyed = new Map([[3, 'form 1 q1'], [4, 'form 1 q1'], [6, 'form 1 q2'], [7, 'form 1 q2']]);
    expect(snapshotOf(2, [onePage(nodes, [], keyed)]).text.split('\n').at(-1)).toBe('required fields still empty: e3 "Questions"');
    const flat = nodes.slice(1);
    expect(snapshotOf(2, [onePage(flat)]).text.split('\n').at(-1)).toBe('required fields still empty: e3 "Yes"');
  });

  it('lists a focusable, named generic, a date picker\'s day, and lets a required empty field past the limit', () => {
    const focusable = { properties: [{ name: 'focusable', value: { value: true } }] };
    const day = snapshotOf(1, [onePage([node('generic', 'January 1, 2024', 1, focusable), node('generic', '', 2, focusable), node('generic', 'Card', 3)])]);
    expect(day.text).toBe('tab 1: 1 elements\ne1 generic "January 1, 2024"');
    const many = Array.from({ length: SNAPSHOT_LIMIT }, (_, place) => node('button', 'b', place + 1));
    const required = node('textbox', 'Name', 9999, { properties: [{ name: 'required', value: { value: true } }] });
    expect(snapshotOf(1, [onePage([...many, node('link', 'l', 9998), required])]).text.split('\n').slice(-3)).toEqual([
      `e${SNAPSHOT_LIMIT + 1} textbox "Name" required`,
      `… 1 more past the first ${SNAPSHOT_LIMIT} of the page or a frame; \`browser read\` for the text`,
      `required fields still empty: e${SNAPSHOT_LIMIT + 1} "Name"`,
    ]);
  });

  it('says a page has nothing to act on', () => {
    expect(snapshotOf(1, [onePage([node('heading', 'Hi', 1)])]).text).toBe('tab 1 has nothing to click or type in');
  });

  it('lists each frame after the page, under its name, its refs in its own session, and names every frame for eval', () => {
    const required = { properties: [{ name: 'required', value: { value: true } }] };
    const form: SnapshotFrame = {
      name: 'f1', session: 'S1', url: 'https://boards.example/form', radioGroups: new Map(),
      nodes: [node('textbox', 'Name', 3, required)], fileInputs: [{ node: 9, name: 'resume' }],
    };
    const ad: SnapshotFrame = { name: 'f2', session: 'S2', url: 'https://ads.example/', nodes: [node('heading', 'Sale', 3)], fileInputs: [], radioGroups: new Map() };
    const made = snapshotOf(2, [onePage([node('button', 'Apply', 3)]), form, ad]);
    expect(made.text).toBe([
      'tab 2: 3 elements',
      'frames: f1 "https://boards.example/form", f2 "https://ads.example/"',
      'e1 button "Apply"',
      'in frame f1:',
      'e2 textbox "Name" required',
      'file inputs the page hides:',
      'e3 file "resume"',
      'required fields still empty: e2 "Name"',
    ].join('\n'));
    expect([...made.refs]).toEqual([['e1', inPage(3)], ['e2', { session: 'S1', node: 3 }], ['e3', { session: 'S1', node: 9 }]]);
    expect(snapshotOf(2, [onePage([]), ad]).text).toBe('tab 2 has nothing to click or type in\nframes: f2 "https://ads.example/"');
  });

  it('gives each frame its own limit, so a long host page leaves an embedded form\'s optional fields', () => {
    const links = Array.from({ length: SNAPSHOT_LIMIT + 1 }, (_, place) => node('link', 'l', place + 1));
    const form: SnapshotFrame = { name: 'f1', session: 'S1', url: 'https://boards.example/form', nodes: [node('textbox', 'Website', 3)], fileInputs: [], radioGroups: new Map() };
    expect(snapshotOf(2, [onePage(links), form]).text.split('\n').slice(-3)).toEqual([
      'in frame f1:',
      `e${SNAPSHOT_LIMIT + 1} textbox "Website"`,
      `… 1 more past the first ${SNAPSHOT_LIMIT} of the page or a frame; \`browser read\` for the text`,
    ]);
  });

  it('keeps a frame\'s ref when the frame is reached through a new session, and marks what is in a region', () => {
    const form = (session: string): SnapshotFrame => ({ ...onePage([
      node('form', 'Apply', 2, { nodeId: '1', childIds: ['2'] }), node('textbox', 'Name', 3, { nodeId: '2' }), node('button', 'Help', 4, { nodeId: '3' }),
    ]), name: 'f1', session, place: 'FRAME' });
    const refs = newRefs();
    const first = viewOf([form('S1')], { session: 'S1', node: 2 });
    expect(first.listed.map((each) => each.inRegion)).toEqual([true, false]);
    first.listed.forEach((each) => refOf(refs, each));
    repointRefs(refs, viewOf([form('S2')]).listed);
    expect([...refs.byRef]).toEqual([['e1', { session: 'S2', node: 3 }], ['e2', { session: 'S2', node: 4 }]]);
  });
});
