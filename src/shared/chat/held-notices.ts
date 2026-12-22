// The block the app's held notices reach main in (notice-hold.ts): information-only notices, a review
// started or held, a queued start started, that woke no turn of their own and ride along before the
// next message that does. Built and recognised here, so the thread shows it as the notice it is and Up
// never puts it in your box.

const HEADING = 'Information only, nothing to answer; held by the app until now:';

export function heldNoticesText(texts: readonly string[]): string {
  return [HEADING, ...texts.map((text) => `- ${text}`)].join('\n');
}

export function isHeldNotices(text: string): boolean {
  return text.startsWith(`${HEADING}\n`);
}

// The block without its heading, which is said to main and not to you: the notices' list alone.
export function heldNoticesList(text: string): string | null {
  return isHeldNotices(text) ? text.slice(HEADING.length + 1) : null;
}

// The held notices one by one, as heldNoticesText was given them.
export function heldNotices(text: string): string[] | null {
  return heldNoticesList(text)?.split('\n').map((line) => line.slice(2)) ?? null;
}
