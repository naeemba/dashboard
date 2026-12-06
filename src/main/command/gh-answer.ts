import { runProgram } from '../app/git';
import { isRecord } from '../../shared/app/is-record';
import { setTimeout as delay } from 'node:timers/promises';

// What gh answers, read the same by every `pr` verb: a lost answer told from GitHub's refusal, and how
// long a lost one is tried again.

// What gh or git answered: whether it exited 0, and what it printed on either stream.
export type ProgramAnswer = { ok: boolean; output: string };

// gh or git in the folder, its exit read rather than thrown: a failed check is an answer, not a
// failure. One that could not start (none installed) has no exit code, and still throws. gh runs as
// long as CI does, inside the scope of the pane or terminal that ran the command, unless given a
// timeout: one killed by it has no exit code either, so it throws too.
export function answering(program: 'gh' | 'glab' | 'git', timeout?: number) {
  return async (folder: string, words: string[]): Promise<ProgramAnswer> => {
    try {
      return { ok: true, output: await runProgram(program, words, folder, { timeout }) };
    } catch (error: unknown) {
      if (!isRecord(error) || typeof error.code !== 'number') throw error;
      return { ok: false, output: `${String(error.stdout ?? '')}${String(error.stderr ?? '')}`.trim() };
    }
  };
}
// What gh printed, a trimmed line each, blank ones left out.
export const lines = (output: string) => output.split('\n').map((line) => line.trim()).filter((line) => line !== '');

export type GitHubPorts = { gh(words: string[]): Promise<ProgramAnswer>; wait(milliseconds: number): Promise<void> };
// gh in the folder, waiting on a real timer: what `dashboard pr` and the app's review start both ask.
export const gitHubIn = (folder: string, timeout?: number): GitHubPorts => ({ gh: (words) => answering('gh', timeout)(folder, words), wait: delay });

// gh's words when the request or its answer was lost on the way, not refused by GitHub: Go's
// `Post "https://...": unexpected EOF`, a reset or timed-out connection, gh's own line when it cannot
// reach the API at all, a 5xx from the API or its GraphQL endpoint (`non-200 OK status code: 502`), and
// GraphQL's own words for a timeout. Only gh's own lines are read: a check row of `gh pr checks` is
// tab-separated and carries the check's description, which may well say `error connecting to postgres`.
const NETWORK_ERROR = /\b(?:Get|Post) "?https?:\/\/|unexpected EOF|connection (?:reset|refused)|i\/o timeout|TLS handshake timeout|error connecting to|HTTP 5\d\d|status code: 5\d\d|Something went wrong while executing your query/;
export const isNetworkError = (answer: ProgramAnswer) => !answer.ok && answer.output.split('\n').some((line) => !line.includes('\t') && NETWORK_ERROR.test(line));
// The waits before each try again, about four minutes in all: a Wi-Fi rejoin, a VPN reconnect or a
// minute of GitHub trouble is outlasted, where one try five seconds on was not.
export const RETRY_WAITS_MS = [5_000, 10_000, 20_000, 40_000, 60_000, 60_000, 60_000];
export const RETRY_MINUTES = Math.round(RETRY_WAITS_MS.reduce((sum, each) => sum + each, 0) / 60_000);

// What GitHub says after a lost try: done, with the line to print; not done, so try again; or unknown,
// a read lost too, so wait another round rather than act twice.
export type Look = { done: string } | 'not done' | 'unknown';

// `words` once, and again after each network error as long as RETRY_WAITS_MS lasts. `look`, asked
// before each try again, says whether the lost one went through: a call that only reads never did.
export async function retried(ports: GitHubPorts, words: string[], look: () => Promise<Look> = async () => 'not done'): Promise<ProgramAnswer> {
  let answer = await ports.gh(words);
  for (const milliseconds of RETRY_WAITS_MS) {
    if (!isNetworkError(answer)) return answer;
    await ports.wait(milliseconds);
    const looked = await look();
    if (typeof looked === 'object') return { ok: true, output: looked.done };
    if (looked === 'not done') answer = await ports.gh(words);
  }
  return answer;
}
