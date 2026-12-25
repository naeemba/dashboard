import { setTimeout as pause } from 'node:timers/promises';
import { failureText } from '../../shared/errors/failure';
import { printable } from '../agents/profiles/profile-cli';
import { askNeverStarting } from '../workers/session-socket';
import { AGENT_REQUEST, parseAgentCommand, turnWatcher } from './agent-cli';
import type { SessionLine } from '../../shared/agents/session-line';

const PAUSE_MS = 300;

async function ask(verb: string, input: Record<string, unknown>): Promise<string> {
  const reply = await askNeverStarting([AGENT_REQUEST, verb, JSON.stringify(input)], process.cwd());
  if (!reply.ok) throw new Error(reply.output);
  return reply.output;
}

const linesAfter = async (session: string, after: number): Promise<SessionLine[]> =>
  (await ask('read', { session, after })).split('\n').filter(Boolean).map((text) => JSON.parse(text) as SessionLine);

// Prints what the session says after line `after`, until its turn is over.
async function follow(session: string, after: number): Promise<void> {
  const isOver = turnWatcher();
  for (let number = after; ;) {
    const lines = await linesAfter(session, number);
    for (const line of lines) process.stdout.write(`${JSON.stringify(line)}\n`);
    if (isOver(lines)) return;
    number = lines.at(-1)?.order ?? number;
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
    const answer = await ask(verb, input);
    if (!follows) {
      if (answer !== '') process.stdout.write(`${answer}\n`);
      return 0;
    }
    // The session and the number of its last line before this, then why a start took its profile, a line each.
    const [first, ...why] = answer.split('\n');
    const [session, before] = first.split(' ');
    if (why.length > 0) process.stderr.write(`${printable(why.join('\n'))}\n`);
    process.stdout.write(`${session}\n`);
    await follow(session, Number(before));
    return 0;
  } catch (error: unknown) {
    process.stderr.write(`${failureText(error)}\n`);
    return 1;
  }
}
