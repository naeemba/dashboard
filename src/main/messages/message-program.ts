import { askRunningApp } from '../workers/session-socket';
import { LINE_VARIABLE } from '../line/line-words';
import { MESSAGE_REQUEST, OUTSIDE_PANE, parseMessageCommand } from './message-cli';

// The whole of the `message` program outside message-cli.ts and the app.
export async function runMessageProgram(words: readonly string[]): Promise<number> {
  const parsed = parseMessageCommand(words);
  const refuse = (message: string) => {
    process.stderr.write(`${message}\n`);
    return 1;
  };
  if (!parsed.ok) return refuse(parsed.message);
  const isOnLine = process.env[LINE_VARIABLE] !== undefined;
  if (!isOnLine && (!process.env.DASHBOARD_PANE || !process.env.DASHBOARD_PANE_PROJECT)) return refuse(OUTSIDE_PANE);
  return askRunningApp([MESSAGE_REQUEST, parsed.to, parsed.text]);
}
