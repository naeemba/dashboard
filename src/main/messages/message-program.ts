import { homedir } from 'node:os';
import { HELP } from '../command/dashboard-cli';
import { isOnLine } from '../line/line-words';
import { readSettings, settingsFilePath } from '../settings/settings-store';
import { askRunningApp, askThen, printed } from '../workers/session-socket';
import { MESSAGE_REQUEST, messageUsage, OUTSIDE_PANE, parseMessageCommand } from './message-cli';

// The whole of the `message` program outside message-cli.ts and the app.
export async function runMessageProgram(words: readonly string[]): Promise<number> {
  const refuse = (message: string) => {
    process.stderr.write(`${message}\n`);
    return 1;
  };
  if (words[0] !== 'send') {
    const isHelp = HELP.has(words[0]);
    // The sandbox hides the settings, so the app says the usage there.
    if (isOnLine()) return askThen([MESSAGE_REQUEST], async (reply) => ({ ...reply, ok: reply.ok && isHelp }));
    const usage = messageUsage(readSettings(settingsFilePath(process.env, homedir()), process.platform === 'darwin').messages.exchangeLimit);
    return printed({ ok: isHelp, output: usage });
  }
  const parsed = parseMessageCommand(words.slice(1));
  if (!parsed.ok) return refuse(parsed.message);
  if (!isOnLine() && (!process.env.DASHBOARD_PANE || !process.env.DASHBOARD_PANE_PROJECT)) return refuse(OUTSIDE_PANE);
  return askRunningApp([MESSAGE_REQUEST, parsed.to, parsed.text]);
}
