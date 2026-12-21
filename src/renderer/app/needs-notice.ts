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
// name, oldest first, so the newest is the one it shows.
export type NoticeState = { known: readonly string[]; shown: readonly Notice[] };
export const NO_NOTICES: NoticeState = { known: [], shown: [] };

// One need of one pane. A pane that asks, is answered and finishes is two needs, each announced once;
// main's next question says something new, so it is a need of its own too.
function keyOf(need: { paneId: string; need: NeedOfYou; saying: string }): string {
  return `${need.paneId} ${need.need} ${need.saying}`;
}

// The next state from the needs standing now, and whether one is new: the sound's cue. A need still
// standing is never announced again, which is what stops a pane that rings every second from sounding
// every second; one that went and came back is new again.
export function stepNotices(state: NoticeState, standing: readonly Standing[]): { state: NoticeState; fresh: boolean } {
  const known = new Set(state.known);
  const now = new Map(standing.map((need) => [keyOf(need), need]));
  const fresh = standing.filter((need) => !known.has(keyOf(need)) && !need.seen);
  // A shown need takes what it says now (main's next question), and goes once answered or looked at.
  const kept = state.shown.flatMap((notice) => {
    const current = now.get(keyOf(notice));
    return current === undefined || current.seen ? [] : [current];
  });
  const shown = [...kept, ...fresh].map(({ paneId, need, project, name, saying }) => ({ paneId, need, project, name, saying }));
  return { state: { known: [...now.keys()], shown }, fresh: fresh.length > 0 };
}

// What the notice says: the project, the pane and what it needs, and how many more stand behind it.
export function noticeText(state: NoticeState): string | null {
  const top = state.shown.at(-1);
  if (top === undefined) return null;
  const more = state.shown.length > 1 ? ` · +${state.shown.length - 1}` : '';
  return `${top.project} · ${top.name} ${top.saying}${more}`;
}

// The words after the pane's name, the ones the desktop banner uses for the same need.
export function needSaying(need: NeedOfYou, blocked: boolean, question: string | null): string {
  if (need === 'done') return 'has finished';
  if (question !== null) return `is asking: ${question}`;
  return blocked ? 'is waiting on a permission' : 'is waiting';
}
