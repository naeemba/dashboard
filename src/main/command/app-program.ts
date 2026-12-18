import { askRunningApp } from '../workers/session-socket';
import { APP_USAGE, appRequestWords } from './app-cli';

export async function runAppProgram(words: readonly string[]): Promise<number> {
  const request = appRequestWords(words);
  if (request === null) {
    process.stderr.write(`dashboard ${APP_USAGE}\n`);
    return 1;
  }
  return askRunningApp(request);
}
