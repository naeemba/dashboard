import { refOf, type Listed, type PageView, type Refs } from './page-snapshot';

// What click, type and press answer under their own line once the page settles: what changed since
// the agent last saw the page, by a snapshot or the last such answer, so the next act rarely needs a
// whole snapshot. The page's address or title, a dialog that opened (with what is in it) or closed,
// an element whose value or state changed, and what was added or taken away, nearest the element
// acted on first. Cut at CHANGE_LINES; a ref here is the tab's own, good for the next act as a
// snapshot's is.

export const CHANGE_LINES = 12;

// Focus follows every click and keystroke: a field that only took it has not changed.
const unfocused = (said: string): string => said.replace(/ focused$/, '');

// The listed ones `picked` keeps, nearest the target in the page's order first, the earlier where
// two are as near; the first listed when the target is not there.
function nearest(listed: readonly Listed[], picked: (each: Listed) => boolean, target: string | null): Listed[] {
  const around = Math.max(0, listed.findIndex((each) => each.key === target));
  return listed.map((each, index) => ({ each, index })).filter(({ each }) => picked(each))
    .sort((one, other) => Math.abs(one.index - around) - Math.abs(other.index - around) || one.index - other.index)
    .map(({ each }) => each);
}

export function changesBetween(before: PageView | null, after: PageView, refs: Refs, target: string | null): string[] {
  if (before === null) return ['`browser snapshot` for what is on the page'];
  // Each line, made only when it is shown, so a ref is handed out only for a line printed.
  const lines: (() => string)[] = [];
  if (after.url !== before.url) lines.push(() => `now at ${after.url} ${JSON.stringify(after.title)}`);
  else if (after.title !== before.title) lines.push(() => `title now ${JSON.stringify(after.title)}`);
  const said = (each: Listed): string => `${refOf(refs, each)} ${each.said}`;
  const opened = [...after.dialogs].filter(([key]) => !before.dialogs.has(key));
  for (const [key, name] of opened) {
    lines.push(() => `opened dialog ${JSON.stringify(name)}:`);
    for (const each of after.listed.filter((listed) => listed.dialog === key)) lines.push(() => `  ${said(each)}`);
  }
  for (const [key, name] of before.dialogs) if (!after.dialogs.has(key)) lines.push(() => `closed dialog ${JSON.stringify(name)}`);
  const was = new Map(before.listed.map((each) => [each.key, each]));
  const now = new Set(after.listed.map((each) => each.key));
  for (const each of after.listed) {
    const old = was.get(each.key);
    if (old !== undefined && unfocused(old.said) !== unfocused(each.said)) lines.push(() => `changed: ${said(each)}`);
  }
  // What a dialog that opened or closed holds is said by that dialog's line.
  const added = nearest(after.listed, (each) => !was.has(each.key) && (each.dialog === null || before.dialogs.has(each.dialog)), target);
  const gone = nearest(before.listed, (each) => !now.has(each.key) && (each.dialog === null || after.dialogs.has(each.dialog)), target);
  for (const each of added) lines.push(() => `new: ${said(each)}`);
  // A ref is printed only for an element shown before: one never shown has none to name.
  for (const each of gone) {
    lines.push(() => {
      const ref = refs.byKey.get(each.key);
      return `gone: ${ref === undefined ? '' : `${ref} `}${each.said}`;
    });
  }
  if (lines.length === 0) return ['nothing on the page changed'];
  if (lines.length <= CHANGE_LINES) return lines.map((line) => line());
  const shown = lines.slice(0, CHANGE_LINES - 1).map((line) => line());
  return [...shown, `… ${lines.length - shown.length} more changes; \`browser snapshot\` for the page`];
}
