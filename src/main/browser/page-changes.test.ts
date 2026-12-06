import { describe, expect, it } from 'vitest';
import { CHANGE_LINES, changesBetween } from './page-changes';
import { newRefs, refOf, type Listed, type PageView } from './page-snapshot';

const listed = (node: number, said: string, dialog: string | null = null): Listed =>
  ({ key: ` ${node}`, node: { session: '', node }, frame: '', section: '', said, compared: said.replace(/ focused\b/, ''), empty: null, file: false, dialog, inRegion: true });
const view = (items: Listed[], dialogs: Record<string, string> = {}, url = 'https://acme.example/', title = 'Jobs'): PageView =>
  ({ url, title, listed: items, dialogs: new Map(Object.entries(dialogs)) });

// Refs as a snapshot of `before` handed them out, e1 on.
const seen = (before: PageView) => {
  const refs = newRefs();
  for (const each of before.listed) refOf(refs, each);
  return refs;
};

describe('changesBetween', () => {
  it('says a field\'s new value and state, not focus moving to it', () => {
    const before = view([listed(1, 'textbox "Name"'), listed(2, 'textbox "Email"')]);
    const after = view([listed(1, 'textbox "Name" = "Ada" focused'), listed(2, 'textbox "Email" invalid')]);
    expect(changesBetween(before, after, seen(before), ' 1')).toEqual(['changed: e1 textbox "Name" = "Ada" focused', 'changed: e2 textbox "Email" invalid']);
    expect(changesBetween(before, view([listed(1, 'textbox "Name" focused'), listed(2, 'textbox "Email"')]), seen(before), ' 1'))
      .toEqual(['nothing on the page changed']);
    const required = view([listed(1, 'textbox "Title" required')]);
    expect(changesBetween(required, view([listed(1, 'textbox "Title" focused required')]), seen(required), ' 1')).toEqual(['nothing on the page changed']);
  });

  it('names a dialog that opened with what is in it, and one that closed without its fields', () => {
    const before = view([listed(1, 'button "Add"')]);
    const opened = view([listed(1, 'button "Add"'), listed(5, 'textbox "Title"', ' 4'), listed(6, 'button "Save"', ' 4')], { ' 4': 'Add experience' });
    const refs = seen(before);
    expect(changesBetween(before, opened, refs, ' 1')).toEqual(['opened dialog "Add experience":', '  e2 textbox "Title"', '  e3 button "Save"']);
    expect(changesBetween(opened, before, refs, ' 6')).toEqual(['closed dialog "Add experience"']);
  });

  it('says a new address or title, and what was added or taken away nearest the target first', () => {
    const before = view([listed(1, 'link "a"'), listed(2, 'button "Go"'), listed(3, 'link "z"'), listed(4, 'link "y"')]);
    const after = view([listed(2, 'button "Go"'), listed(8, 'link "new near"'), listed(4, 'link "y"'), listed(9, 'link "new far"')], {}, 'https://acme.example/2', 'Next');
    expect(changesBetween(before, after, seen(before), ' 2')).toEqual([
      'now at https://acme.example/2 "Next"',
      'new: e5 link "new near"',
      'new: e6 link "new far"',
      'gone: e1 link "a"',
      'gone: e3 link "z"',
    ]);
    expect(changesBetween(before, view(before.listed, {}, before.url, 'Renamed'), seen(before), null)).toEqual(['title now "Renamed"']);
  });

  it('cuts a long answer, handing refs out only for the lines it prints', () => {
    const after = view(Array.from({ length: CHANGE_LINES + 5 }, (_, index) => listed(index + 1, `link "${index}"`)));
    const refs = newRefs();
    const lines = changesBetween(view([]), after, refs, null);
    expect(lines).toHaveLength(CHANGE_LINES);
    expect(lines.at(-1)).toBe('… 6 more changes; `browser snapshot` for the page');
    expect(refs.byRef.size).toBe(CHANGE_LINES - 1);
  });

  it('asks for a snapshot when there was no look to tell it against', () => {
    expect(changesBetween(null, view([]), newRefs(), null)).toEqual(['`browser snapshot` for what is on the page']);
  });
});
