import type { NeedOfYou } from '../../shared/panes/waiting';

// The notice at the top right of the title row and its sound: which panes it names, and when it is new
// enough to play. It is drawn from what every redraw already knows (needOf, through the renderer), not
// from the places a pane starts asking, so it never disagrees with the tab strip about who wants you.

// A pane that needs you right now. `seen` is whether you are already looking at it: main asking on the
// screen in front of you is not news, so it is neither shown nor sounded, and not later either.
export type Standing = {
  paneId: string; need: NeedOfYou; project: string; name: string; saying: string; seen: boolean;
};
export type Notice = Omit<Standing, 'seen'>;

// `known` is every need that stood at the last redraw, shown or not; `shown` the ones the notice can
// name, oldest first (noticeTop picks the one it shows).
export type NoticeState = { known: readonly string[]; shown: readonly Notice[] };
export const NO_NOTICES: NoticeState = { known: [], shown: [] };

// One need of one pane. A pane that asks, is answered and finishes is two needs, each announced once;
// main's next question says something new, so it is a need of its own too.
function keyOf(entry: { paneId: string; need: NeedOfYou; saying: string }): string {
  return `${entry.paneId} ${entry.need} ${entry.saying}`;
}

// The next state from the needs standing now, and whether one new is asking: the sound's cue. A need
// still standing is never announced again, which is what stops a pane that rings every second from
// sounding every second; one that went and came back is new again. A finished worker is shown, never
// sounded: it wants nothing of you until main has read its report (panes-decision-9).
export function stepNotices(state: NoticeState, standing: readonly Standing[]): { state: NoticeState; chime: boolean } {
  const known = new Set(state.known);
  const now = new Map(standing.map((entry) => [keyOf(entry), entry]));
  const fresh = standing.filter((entry) => !known.has(keyOf(entry)) && !entry.seen);
  // A shown need picks up the pane's current name, and goes once answered or looked at.
  const kept = state.shown.flatMap((notice) => {
    const current = now.get(keyOf(notice));
    return current === undefined || current.seen ? [] : [current];
  });
  const shown = [...kept, ...fresh].map(({ paneId, need, project, name, saying }) => ({ paneId, need, project, name, saying }));
  return { state: { known: [...now.keys()], shown }, chime: fresh.some((entry) => entry.need === 'asking') };
}

// The notice it names: the newest that is asking, else the newest finished worker. A worker finishing
// never covers one held up on you, the order mostPressing gives the tab beside it.
export function noticeTop(state: NoticeState): Notice | undefined {
  return state.shown.findLast((notice) => notice.need === 'asking') ?? state.shown.at(-1);
}

// The pane the jump key lands on: the one named, only while it is asking. A finished worker's report is
// main's to read first, so the key goes on walking the manager's list past one.
export function askingTop(state: NoticeState): Notice | undefined {
  const top = noticeTop(state);
  return top?.need === 'asking' ? top : undefined;
}

// What the notice says: the project, the pane and what it needs, and how many more stand behind it.
export function noticeText(state: NoticeState): string | null {
  const top = noticeTop(state);
  if (top === undefined) return null;
  const more = state.shown.length > 1 ? ` · +${state.shown.length - 1}` : '';
  return `${top.project} · ${top.name} ${top.saying}${more}`;
}

// The words after the pane's name, in the notice and in the desktop banner for the same need.
export function needSaying(need: NeedOfYou, blocked: boolean, question: string | null): string {
  if (need === 'done') return 'has finished';
  if (question !== null) return `is asking: ${question}`;
  return blocked ? 'is waiting on a permission' : 'is waiting';
}
