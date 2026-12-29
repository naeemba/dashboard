import { timeOf } from '../../shared/app/age';
import {
  isFinishedColumn, pullRequestLabel, type Board,
} from '../../shared/board/board';
import type { ColumnType } from '../../shared/board/column-type';
import {
  PULL_REQUEST_GLYPHS, PULL_REQUEST_WORDS, type PullRequestShown, type PullRequestStatus,
} from '../../shared/board/pull-request-status';
import type { WorkerStatus } from '../../shared/workers/worker-roster';
import type { PaneSummary } from '../../shared/manager/manager';

// What a project's one line on the manager says (manager-decision-5): its workers by state, its cards
// in hand, its open pull requests, and the last thing that happened. Decided here so the row and its
// redraw read one answer.

// The four states a row tells apart. The roster's seven fold into them: stalled is still at work
// (Needs you says it), limited is a pause, blocked is an agent asking, done is idle.
export type FleetState = 'working' | 'asking' | 'paused' | 'idle';

export const FLEET_GLYPHS: Record<FleetState, string> = {
  working: '●',
  asking: '?',
  paused: '◐',
  idle: '○',
};

const FROM_ROSTER: Record<WorkerStatus, FleetState> = {
  working: 'working', stalled: 'working', paused: 'paused', limited: 'paused',
  blocked: 'asking', done: 'idle', idle: 'idle',
};

// A pane no main dispatched (main itself, a shell) is no worker and is not counted. A worker's pane
// ringing is it asking, whatever its hooks last said.
export function fleetState(pane: PaneSummary): FleetState | null {
  if (pane.worker === null) return null;
  return pane.state === 'waiting' ? 'asking' : FROM_ROSTER[pane.worker];
}

export type WorkerGroup = { state: FleetState; count: number };

// Only the states with a worker in them, in FLEET_GLYPHS' order.
export function workerGroups(panes: readonly PaneSummary[]): WorkerGroup[] {
  const states = panes.map(fleetState);
  return (Object.keys(FLEET_GLYPHS) as FleetState[])
    .map((state) => ({ state, count: states.filter((each) => each === state).length }))
    .filter((group) => group.count > 0);
}

export type TypeCount = { type: ColumnType; count: number };

const COUNTED_TYPES = ['not started', 'in progress'] as const satisfies readonly ColumnType[];

// The cards waiting and the ones under way, always both so the row's figures line up down the list.
// A subtask beside its parent is not counted: a card split six ways is one piece of work. One under way
// while its parent waits is counted there, or the row shows nothing in hand.
export function cardCounts(board: Board | undefined): TypeCount[] {
  return COUNTED_TYPES.map((type) => {
    const cards = (board?.columns ?? []).flatMap((column) => (column.type === type ? column.cards : []));
    const here = new Set(cards.map((card) => card.id));
    return { type, count: cards.filter((card) => card.parent === null || !here.has(card.parent)).length };
  });
}

export type OpenPullRequest = { number: number; status: PullRequestStatus | null; title: string };

// Red first, so the one to look at is not the one cut off the row's end, then by number.
const failedFirst = (pull: OpenPullRequest) => (pull.status === 'failed' ? 0 : 1);

// Every card still in play with a pull request the sweep has not seen merge.
export function openPullRequests(
  board: Board | undefined, pulls: Readonly<Record<string, PullRequestShown>>,
): OpenPullRequest[] {
  if (!board) return [];
  return board.columns
    .flatMap((column, index) => (isFinishedColumn(board, index) ? [] : column.cards))
    .flatMap((card) => {
      const status = pulls[card.id]?.status ?? null;
      return card.pullRequest === undefined || status === 'merged' ? [] : [{ number: card.pullRequest, status, title: card.title }];
    })
    .sort((first, second) => failedFirst(first) - failedFirst(second) || first.number - second.number);
}

// `#41 ✓`, or the number alone when the sweep has nothing to say of it.
export function pullRequestText(pull: OpenPullRequest): string {
  const label = pullRequestLabel(pull.number);
  return pull.status === null ? label : `${label} ${PULL_REQUEST_GLYPHS[pull.status]}`;
}

export type FleetEvent = { kind: string; at: number };

const PANE_EVENTS = { waiting: 'asked', exited: 'exited' } as const;

// The newest of what the app has a time for: a card changed, a pull request's status turned while
// the app watched, a worker's pane asked or died, a worker went silent. A pane printing is not one: a spinner prints
// every second and would be every project's last event.
export function lastEvent(
  panes: readonly PaneSummary[], board: Board | undefined, pulls: Readonly<Record<string, PullRequestShown>>,
): FleetEvent | null {
  const events: FleetEvent[] = [
    ...(board?.columns ?? []).flatMap((column) => column.cards.flatMap((card) => {
      const at = timeOf(card.updatedAt);
      return at === undefined ? [] : [{ kind: `card in ${column.name}`, at }];
    })),
    ...Object.values(pulls).flatMap((pull) => (
      pull.status === null || !pull.turned || pull.since === undefined ? [] : [{ kind: PULL_REQUEST_WORDS[pull.status], at: pull.since }]
    )),
    ...panes.flatMap((pane): FleetEvent[] => [
      ...(pane.worker !== null && pane.state !== 'quiet' && pane.lastPrintedAt > 0 ? [{ kind: PANE_EVENTS[pane.state], at: pane.lastPrintedAt }] : []),
      ...(pane.silentSince === null ? [] : [{ kind: 'stalled', at: pane.silentSince }]),
    ]),
  ];
  return events.reduce<FleetEvent | null>((newest, event) => (newest === null || event.at > newest.at ? event : newest), null);
}
