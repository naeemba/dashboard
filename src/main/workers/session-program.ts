import { hookArguments, olderNotifyArguments, outsidePaneRefusal, parseSessionCommand, readsHookInput } from './session-cli';
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { askRunningApp } from './session-socket';

// The whole of the `session` program outside session-cli.ts and the app: the arguments and the folder
// out, a line back. A spelling mistake, and a claim outside a pane that names no project, are answered
// here, without the app; everything else is the app's to decide, because the panes are its. Two doors
// run it: session-cli-entry.ts, the file DASHBOARD_SESSION names, and `dashboard pane`.
export async function runSessionProgram(given: readonly string[]): Promise<number> {
  // A hook hands its input on stdin. A terminal has none to hand, and reading one would wait for good,
  // so a --stop-input or --prompt-input typed by hand sends nothing from the hook.
  const input = readsHookInput(given) && !process.stdin.isTTY ? await readStdin() : undefined;
  const commandArguments = hookArguments(given, input, transcriptTail);
  const parsed = parseSessionCommand(commandArguments);
  if (!parsed.ok) {
    process.stderr.write(`${parsed.message}\n`);
    return 1;
  }
  // DASHBOARD_SOCKET is what every pane the app opens carries, and nothing else does.
  const refusal = process.env.DASHBOARD_SOCKET === undefined ? outsidePaneRefusal(parsed.command) : null;
  if (refusal !== null) {
    process.stderr.write(`${refusal}\n`);
    return 1;
  }
  return askRunningApp(commandArguments, olderNotifyArguments(commandArguments));
}

// The end of a session's transcript, where a failed turn's API error is the last entry, or undefined
// for one that cannot be read.
const TAIL_BYTES = 64 * 1024;
function transcriptTail(file: string): string | undefined {
  let descriptor: number | undefined;
  try {
    descriptor = openSync(file, 'r');
    const { size } = fstatSync(descriptor);
    const length = Math.min(size, TAIL_BYTES);
    const buffer = Buffer.alloc(length);
    readSync(descriptor, buffer, 0, length, size - length);
    return buffer.toString('utf8');
  } catch {
    return undefined;
  } finally {
    if (descriptor !== undefined) closeSync(descriptor);
  }
}

async function readStdin(): Promise<string> {
  let text = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) text += String(chunk);
  return text;
}
