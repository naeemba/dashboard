import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { AgentRecord, Content, ToolCallContent } from '../../shared/agents/agent-record';
import { jsonText, textIn } from '../../shared/agents/content-text';
import type { SessionLine } from '../../shared/agents/session-line';
import { cut, oneLineCut } from '../../shared/workers/done-report';
import { readText } from '../app/missing-file';
import { replaceFile } from '../app/replace-file';
import type { Launch } from './agent-launch';

// A chat that goes on from one with another agent (docs/agents/README.md#on-another-agent): what the new
// agent is told of it. A summary goes ahead of the person's first message, and the whole conversation is a
// file it can read. Both are made here from the records, with no model: the agent before can be at its limit,
// and asking it would add to a chat that is to stay as it was (agents-decision-17).

type Said = { kind: 'said'; who: 'person' | 'agent'; text: string };
type Did = { kind: 'did'; title: string; files: string[]; output: string };
type Part = Said | Did;

const OUTPUT_KEPT = 2000;
// Of the summary: the agent has the file for the rest.
const ASKED_KEPT = 600;
const LAST_KEPT = 4000;
// The first says what it is all about, and the last where it is now.
const MOST_ASKED = 12;
const MOST_FILES = 60;

type ToolCall = Extract<AgentRecord, { kind: 'tool-call' }>;
type Message = Extract<AgentRecord, { kind: 'message' }>;

const wordsOf = (content: readonly Content[] = []): string =>
  content.map((part) => (part.type === 'image' ? '[an image]' : textIn(part))).join('');

// What the two of them said and what the agent did, in order: its thoughts and its subagents' steps are left out.
function partsOf(lines: readonly SessionLine[], own: string | null): { parts: Part[]; plan: string } {
  const parts = new Map<string, Part>();
  const calls = new Map<Did, { pieces: ToolCallContent[]; output: unknown }>();
  const terminals = new Map<string, string>();
  let plan = '';
  const place = <Kind extends Part>(key: string, empty: Kind): Kind => {
    const there = parts.get(key) as Kind | undefined;
    if (there !== undefined) return there;
    parts.set(key, empty);
    return empty;
  };
  function message({ id, who, content, append }: Message): void {
    if (who !== 'person' && who !== 'agent') return;
    const said = place<Said>(`${who} ${id}`, { kind: 'said', who, text: '' });
    said.text = (content === undefined ? said.text : wordsOf(content)) + wordsOf(append);
  }
  function call({ id, title, name, content, append = [], output }: ToolCall): void {
    const did = place<Did>(`call ${id}`, { kind: 'did', title: '', files: [], output: '' });
    did.title = title ?? (did.title || (name ?? ''));
    const before = calls.get(did) ?? { pieces: [], output: undefined };
    calls.set(did, { pieces: [...content ?? before.pieces, ...append], output: output ?? before.output });
  }
  for (const line of lines) {
    if (line.kind !== 'event' || line.session !== own) continue;
    const { record } = line;
    if (record.kind === 'message') message(record);
    else if (record.kind === 'tool-call') call(record);
    else if (record.kind === 'terminal') terminals.set(record.id, (record.output ?? terminals.get(record.id) ?? '') + (record.append ?? ''));
    else if (record.kind === 'plan') plan = 'entries' in record ? record.entries.map(({ text, status }) => `- ${text} (${status})`).join('\n') : 'text' in record ? record.text : '';
  }
  // At the end: a command's output can come after the call that points to it.
  for (const [did, { pieces, output }] of calls) {
    // What it only read is no change, and is in the call's title.
    did.files = [...new Set(pieces.flatMap((piece) => (piece.type === 'file-change' ? piece.files.map((file) => file.path) : [])))];
    const shown = pieces.map((piece) => (piece.type === 'terminal' ? terminals.get(piece.id) ?? '' : piece.type === 'file-change' || piece.type === 'session' ? '' : textIn(piece))).filter(Boolean).join('\n');
    did.output = shown === '' && did.files.length === 0 && output != null ? jsonText(output) : shown;
  }
  return { parts: [...parts.values()], plan };
}

function partText(part: Part, agent: string): string {
  if (part.kind === 'said') return part.text.trim() === '' ? '' : `## ${part.who === 'person' ? 'The person' : agent}\n\n${part.text.trim()}`;
  const output = part.output.trim() === '' ? '' : `\n\n${cut(part.output.trim(), OUTPUT_KEPT)}`;
  return `### ${agent} did: ${part.title || 'something it gave no name'}${part.files.length === 0 ? '' : `\n\nChanged: ${part.files.join(', ')}`}${output}`;
}

const listed = (items: string[]): string => items.map((item) => `- ${item}`).join('\n');

// The first of them and the latest, with how many are between.
function mostOf(items: string[], most: number): string[] {
  if (items.length <= most) return items;
  const head = Math.ceil(most / 4);
  return [...items.slice(0, head), `… ${items.length - most} more, in the file …`, ...items.slice(items.length - (most - head))];
}

// `agent` is the name of the one before, and `earlier` the conversation that chat itself went on from.
export function carriedChat({ agent, lines, own, earlier, file }: { agent: string; lines: SessionLine[]; own: string | null; earlier: string; file: string }): { summary: string; conversation: string } {
  const { parts, plan } = partsOf(lines, own);
  const said = (who: Said['who']): string[] => parts.flatMap((part) => (part.kind === 'said' && part.who === who && part.text.trim() !== '' ? [part.text.trim()] : []));
  const files = [...new Set(parts.flatMap((part) => (part.kind === 'did' ? part.files : [])))];
  const sections: [string, string][] = [
    ['What the person asked there', listed(mostOf(said('person').map((text) => oneLineCut(text, ASKED_KEPT)), MOST_ASKED))],
    ['Files that were changed there', listed(mostOf(files, MOST_FILES))],
    ['The plan there', cut(plan, LAST_KEPT)],
    [`The last thing ${agent} said there`, cut(said('agent').at(-1) ?? '', LAST_KEPT)],
  ];
  return {
    summary: [
      `This chat goes on from one the person had with ${agent} in the same folder. You were not in it, and what you know of it is this summary, made by the app.${earlier === '' ? '' : ' That one went on from another itself, which the file has too.'} It is there for you to know, and asks nothing of you by itself. Things can have changed since: look before you rely on it.`,
      `The whole conversation is in ${file}. Read it when you need more than this.`,
      ...sections.filter(([, text]) => text !== '').map(([title, text]) => `## ${title}\n\n${text}`),
    ].join('\n\n'),
    conversation: `${[earlier.trim(), `# The conversation with ${agent}`, ...parts.map((part) => partText(part, agent))].filter((text) => text !== '').join('\n\n')}\n`,
  };
}

// Under the runner's folder, which the sandbox hides from every agent but for the one folder that is its own
// (`carried` in the request). Kept as long as the records are: a chat started again needs it again.
const placeOf = (runnerFolder: string, session: string) => {
  const folder = path.join(runnerFolder, 'carried', session);
  return { folder, summary: path.join(folder, 'summary.md'), conversation: path.join(folder, 'conversation.md') };
};

export function carry(runnerFolder: string, session: string, before: { id: string; agent: string; agentSession: string | null; lines: SessionLine[] }): void {
  const { folder, summary, conversation } = placeOf(runnerFolder, session);
  const carried = carriedChat({
    agent: before.agent, lines: before.lines, own: before.agentSession, earlier: readText(placeOf(runnerFolder, before.id).conversation) ?? '', file: conversation,
  });
  // As the spool is: the person's alone.
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  replaceFile(conversation, carried.conversation, 0o600);
  // The last, as it is what says that there is something carried.
  replaceFile(summary, carried.summary, 0o600);
}

// The launch of a session that goes on from another, with what was carried into it. Any other as it is.
export function withCarried(launch: Launch, runnerFolder: string, session: string): Launch {
  const { folder, summary } = placeOf(runnerFolder, session);
  const background = readText(summary);
  return background === null ? launch : { ...launch, background, sandbox: { ...launch.sandbox, carried: folder } };
}
