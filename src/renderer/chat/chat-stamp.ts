import { clockTime } from '../../shared/chat/chat-status';
import type { ChatEntry, Stamp } from '../../shared/chat/chat-transcript';

export const pad = (value: number): string => String(value).padStart(2, '0');

// The day in local time, `2026-11-01`.
export const localDate = (at: Date): string => `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;

// The line above a message: its time as the status line gives it, and the model that wrote it. The
// date is added on the first message of each day, judged against the stamped message before it
// (`previousAt`), never against the clock: a line drawn once stays right however long the pane stays
// open. Empty when the message says neither.
export function stampText(stamp: Stamp, previousAt: number | undefined): string {
  const parts: string[] = [];
  if (stamp.at !== undefined) {
    const at = new Date(stamp.at);
    const time = clockTime(stamp.at) ?? '';
    const sameDay = previousAt !== undefined && new Date(previousAt).toDateString() === at.toDateString();
    parts.push(sameDay ? time : `${localDate(at)} ${time}`);
  }
  if (stamp.model) parts.push(stamp.model);
  return parts.join(' · ');
}

// The time of an entry that draws a stamp line, the `previousAt` of the next: a notice keeps its time
// but draws none, so a day it crosses would otherwise go unmarked on the message after it.
export const drawnStampAt = (entry: ChatEntry): number | undefined => (entry.kind === 'user' || entry.kind === 'text' ? entry.at : undefined);
