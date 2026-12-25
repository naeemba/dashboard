import type { SandboxRole } from '../../sandbox/sandbox-request';

// Whom a session's guides are for. Apart from guides.ts, whose page guide brings a whole Markdown library into
// the board command, and that is the hook before every edit.

// Whom they are for, as readerWords writes it: what a guide says can differ by role and level.
export const GUIDE_READER_VARIABLE = 'DASHBOARD_GUIDE_READER';

export type Role = SandboxRole['role'];
export type GuideReader = { role: Role; readOnly: boolean };
export const EVERYONE = ['main', 'manager', 'worker'] as const;

// Only the main agent writes on the board, by choice (agents-decision-10).
export const changesBoard = ({ role, readOnly }: GuideReader): boolean => role === 'main' && !readOnly;
// On the one its worktree was made for, through the app.
export const commentsOnCard = ({ role, readOnly }: GuideReader): boolean => role === 'worker' && !readOnly;

export const readerWords = ({ role, readOnly }: GuideReader): string => (readOnly ? `${role} read-only` : role);
// A terminal names nobody, and reads what a project's main agent does.
export function readerOf(words: string | undefined): GuideReader {
  const [role, level] = (words ?? '').split(' ');
  return { role: EVERYONE.find((each) => each === role) ?? 'main', readOnly: level === 'read-only' };
}
