import { baseName } from '../../shared/app/base-name';
import { clampIndex, heldIndex } from '../../shared/app/clamp-index';
import { cardAt, selectionOf, type Board } from '../../shared/board/board';
import { PULL_REQUEST_GLYPHS, type PullRequestShown } from '../../shared/board/pull-request-status';
import {
  alertSummary, answerTarget, lineKey, paneAge, projectMembers, stateLabel, type ManagerLine, type ManagerRow,
  type PaneSummary, type ProjectMember,
} from '../../shared/manager/manager';
import type { ScannedWorktree } from '../../shared/ship/git-worktrees';
import { paneTokens } from '../../shared/usage/usage';
import { memoryText } from '../../shared/processes/scope-memory';
import { awayPartText, type AwayEvent } from '../../shared/manager/away';
import { NEED_LABELS, type Need } from '../../shared/manager/needs-you';
import type { Direction } from '../../shared/panes/terminals';
import { logEnd } from '../../shared/jobs/job-result';
import { propertyGroups, type PropertyGroup } from '../board/card-properties';
import type { JobTail } from './job-tails';

// What the column beside the manager's list shows for the selected line (manager-decision-7).
// `properties` are a card's, to read and not to walk (manager-decision-12).
// `items` are the rows Right walks into: a question's numbered answers, each also a digit, or a
// project's panes and worktrees (manager-decision-9), `members` then holding the line behind each,
// which the keys act on once the keyboard is on it. `members` is empty for answers.
export type Preview = { heading: string; lines: string[]; properties: PropertyGroup[]; items: string[]; members: ProjectMember[] };

export type PreviewReads = {
  rows: readonly ManagerRow[];
  boardOf(projectPath: string): Board | undefined;
  pullRequestsOf(projectPath: string): Readonly<Record<string, PullRequestShown>>;
  worktreesOf(projectPath: string): readonly ScannedWorktree[];
  // `clean`, `dirty` or nothing yet, as the status bar says it.
  dirtyText(worktreePath: string): string;
  // The end of a job's log (job-tails.ts), undefined until it is read.
  jobTail(id: string): JobTail | undefined;
};

type Body = Omit<Preview, 'heading'>;

const NOTHING: Body = { lines: [], properties: [], items: [], members: [] };

const text = (lines: string[]): Body => ({ ...NOTHING, lines });

// A pane's screen. A screen taking a digit prints its question and then each numbered answer
// (chat-row-answers.ts rowLines), so the answers become rows; any other screen is lines to read.
// `takesDigit` is answerTarget's, so the preview lists answers exactly where a digit gives one.
function paneBody(pane: PaneSummary | undefined, takesDigit: boolean): Body {
  if (!pane) return NOTHING;
  const tail = pane.tail();
  return takesDigit
    ? { ...NOTHING, lines: tail.slice(0, 1), items: tail.slice(1) }
    : text(tail);
}

// A card's properties, its project and branch, then the checks a red pull request failed on.
function cardBody(projectPath: string, project: string, cardId: string, reads: PreviewReads): Body {
  const board = reads.boardOf(projectPath);
  const at = board ? selectionOf(board, cardId) : null;
  const card = board && at ? cardAt(board, at) : undefined;
  if (!board || !at || !card) return NOTHING;
  const pull = reads.pullRequestsOf(projectPath)[cardId];
  const groups = propertyGroups(board, card, pull).map(({ title, properties }) => ({
    title,
    // `action` stays behind: the rows are to read.
    properties: properties.map(({ label, value, unset, glyph, under }) => ({
      label, unset, glyph, under, value: label === 'Pull request' && pull?.status ? `${PULL_REQUEST_GLYPHS[pull.status]} ${value}` : value,
    })),
  }));
  const failed = pull?.status === 'failed' ? pull.failedChecks ?? [] : [];
  return {
    ...NOTHING,
    properties: [
      ...groups.filter(({ title }) => title === 'Properties'),
      { title: 'Project', properties: [{ label: 'Project', value: project, glyph: 'folder' }] },
      ...groups.filter(({ title }) => title === 'Branch'),
      ...(failed.length > 0 ? [{ title: 'Failed checks', properties: failed.map((name) => ({ label: 'Failed check', value: name, glyph: 'error' as const })) }] : []),
    ],
  };
}

function paneAt(rows: readonly ManagerRow[], slot: number, index: number): PaneSummary | undefined {
  return rows.find((row) => row.slot === slot)?.panes.find((pane) => pane.index === index);
}

const projectName = (rows: readonly ManagerRow[], path: string): string => rows.find((row) => row.path === path)?.name ?? baseName(path);

// A failed job's log by its path, then its end once main has read it.
export function jobLines(log: string, tail: JobTail | undefined): string[] {
  return [`Log: ${log}`, ...jobTailLines(tail)];
}

function jobTailLines(tail: JobTail | undefined): readonly string[] {
  if (tail === undefined) return ['Reading its end…'];
  if (tail.kind === 'gone') return ['The queue keeps this job no more.'];
  if (tail.kind === 'failed') return [`Not read: ${tail.reason}`];
  return ['', ...logEnd(tail.lines)];
}

// A need and an away event both point at a pane, a card or a job.
function targetBody(source: Need | AwayEvent, takesDigit: boolean, reads: PreviewReads): Body {
  const { target } = source;
  if (target.kind === 'pane') return paneBody(paneAt(reads.rows, source.slot, target.index), takesDigit);
  if (target.kind === 'job') return text(jobLines(target.log, reads.jobTail(target.id)));
  return cardBody(source.projectPath, source.project, target.cardId, reads);
}

function bodyOf(line: ManagerLine, reads: PreviewReads): Body {
  const takesDigit = answerTarget(line)?.answers === 'digit';
  switch (line.kind) {
    case 'need': {
      const body = targetBody(line.need, takesDigit, reads);
      return line.need.said ? { ...body, lines: [line.need.said, ...body.lines] } : body;
    }
    case 'away-event': return targetBody(line.event, takesDigit, reads);
    case 'away': return NOTHING;
    case 'pane': return paneBody(line.pane, takesDigit);
    case 'worktree': {
      const { entry } = line.worktree;
      const card = entry ? cardBody(entry.projectPath, projectName(reads.rows, entry.projectPath), entry.cardId, reads) : NOTHING;
      return card.properties.length > 0 ? card : text([line.worktree.branch]);
    }
    case 'project': {
      const members = projectMembers(line.row, reads.worktreesOf(line.row.path));
      return { ...NOTHING, lines: [alertSummary(line.row.panes)], items: members.map((member) => memberText(member, reads)), members };
    }
    default: return line satisfies never;
  }
}

// Each part is left out when empty, so a shell with no agent reads `terminal 2 · 3m`.
function memberText(line: ProjectMember, reads: PreviewReads): string {
  const join = (parts: string[]) => parts.filter(Boolean).join(' · ');
  if (line.kind === 'worktree') {
    const { worktree } = line;
    return join([worktree.title, reads.dirtyText(worktree.worktreePath)]);
  }
  const { pane } = line;
  return join([headingOf(line), paneAge(pane.lastPrintedAt), paneTokens(pane.tokens), memoryText(pane.memory)]);
}

// The status bar names a need the same way.
export function headingOf(line: ManagerLine): string {
  switch (line.kind) {
    case 'need': return [line.need.project, line.need.subject, NEED_LABELS[line.need.kind]].join(' · ');
    case 'pane': return [line.pane.name, stateLabel(line.pane)].filter(Boolean).join(' · ');
    case 'worktree': return line.worktree.title;
    case 'project': return line.row.name;
    case 'away': return `${awayPartText(line.part, line.count)} while you were away`;
    case 'away-event': return [line.event.project, line.event.subject].join(' · ');
    default: return line satisfies never;
  }
}

// Read only for the selected line: a pane's screen comes off its live terminal.
export function previewOf(line: ManagerLine | undefined, reads: PreviewReads): Preview | null {
  return line ? { heading: headingOf(line), ...bodyOf(line, reads) } : null;
}

// Where an arrow leaves the keyboard: on the list (null) or on one of the preview's items. Right
// goes in and Left comes out only while the preview has items; inside, Up and Down walk them and
// stop at either end.
export function previewFocus(focus: number | null, direction: Direction, items: number): number | null {
  if (items === 0 || direction === 'left') return null;
  if (focus === null) return direction === 'right' ? 0 : null;
  if (direction === 'right') return focus;
  return clampIndex(focus + (direction === 'down' ? 1 : -1), items - 1);
}

// The item the keyboard stays on after a redraw. On a project's list, the same pane or worktree
// wherever it moved, or the place it held once it has gone, as a removed worktree leaves its row; the
// list ticks every half minute with its ages, so it is never compared as text. On a question, back to
// the list once the question has gone or another has taken its place: a Claude screen queues its asks,
// so answering one shows the next with the same number of answers, and an Enter meant for the first
// must not give the second.
export function heldFocus(focus: number | null, before: Preview | null, after: Preview | null): number | null {
  if (focus === null || !after?.items.length) return null;
  if (after.members.length > 0) {
    const focusedBefore = before?.members[focus];
    return heldIndex(after.members.map(lineKey), focusedBefore && lineKey(focusedBefore), focus);
  }
  return sameQuestion(before, after) ? focus : null;
}

function sameQuestion(before: Preview | null, after: Preview | null): boolean {
  return JSON.stringify(before?.lines) === JSON.stringify(after?.lines)
    && JSON.stringify(before?.items) === JSON.stringify(after?.items);
}

// The line under the preview's items: which keys walk them.
export function previewHint(preview: Preview, focus: number | null, binding: (action: string) => string): string {
  if (preview.members.length === 0) return `A digit answers · ${binding('manager-select-right')} walks the answers`;
  return focus === null
    ? `${binding('manager-open')} walks them`
    : `${binding('manager-open')} goes there · ${binding('manager-select-left')} goes back to the list`;
}

// The line the keys act on while the keyboard is in the preview: the project's pane or worktree it is
// on, or null on a question's answers, which act on the selected line itself.
export function focusedMember(preview: Preview | null, focus: number | null): ProjectMember | null {
  return focus === null ? null : preview?.members[focus] ?? null;
}
