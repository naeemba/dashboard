// What the app says to a page's main. Most of it asks main to act: a worker's report, a job's result, a
// conflict. One that only says something began or waits is information only, marked so where it is
// built, and is never typed by itself: every one costs main a whole turn re-reading its context to
// acknowledge a line. It is held, and goes in a block before the next message that wakes main anyway, a
// notice or what you type (chat-decision-19).
export type InformationOnly = { readonly informationOnly: string };
export type MainNotice = string | InformationOnly;

export const informationOnly = (text: string): InformationOnly => ({ informationOnly: text });

export const wakesMain = (notice: MainNotice): notice is string => typeof notice === 'string';

export const noticeText = (notice: MainNotice): string => (wakesMain(notice) ? notice : notice.informationOnly);
