import { setTimeout as pause } from 'node:timers/promises';
import { failureText } from '../../shared/errors/failure';
import { askNeverStarting } from '../workers/session-socket';
import { AGENT_REQUEST, parseAgentCommand, turnWatcher } from './agent-cli';
import type { SpoolLine } from './spool';

const PAUSE_MS = 300;

async function ask(verb: string, input: Record<string, unknown>): Promise<string> {
  const reply = await askNeverStarting([AGENT_REQUEST, verb, JSON.stringify(input)], process.cwd());
  if (!reply.ok) throw new Error(reply.output);
  return reply.output;
}

const linesAfter = async (session: string, after: number): Promise<SpoolLine[]> =>
  (await ask('read', { session, after })).split('\n').filter(Boolean).map((text) => JSON.parse(text) as SpoolLine);

// Prints what the session says after line `after`, until its turn is over.
async function follow(session: string, after: number): Promise<void> {
  const isOver = turnWatcher();
  for (let number = after; ;) {
    for (const line of await linesAfter(session, number)) {
      process.stdout.write(`${JSON.stringify(line)}\n`);
      number = line.order;
      if (isOver(line)) return;
    }
    await pause(PAUSE_MS);
  }
}

// The `agent` program outside agent-cli.ts and the app.
export async function runAgentProgram(words: readonly string[]): Promise<number> {
  const command = parseAgentCommand(words);
  if ('message' in command) {
    process.stderr.write(`${command.message}\n`);
    return 1;
  }
  const { verb, input, follows } = command;
  try {
    const before = follows && verb !== 'start' ? (await linesAfter(String(input.session), 0)).at(-1)?.order ?? 0 : 0;
    const answer = await ask(verb, input);
    if (answer !== '') process.stdout.write(`${answer}\n`);
    if (follows) await follow(answer, before);
    return 0;
  } catch (error: unknown) {
    process.stderr.write(`${failureText(error)}\n`);
    return 1;
  }
}
