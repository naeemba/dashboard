import { describe, expect, it } from 'vitest';
import { applyEvent, applyMessage, EMPTY_TRANSCRIPT, type ChatEntry } from '../../shared/chat/chat-transcript';
import type { PermissionAsk } from '../../shared/chat/chat-elicitation';
import type { JobResult } from '../../shared/jobs/job-result';
import { doneReport } from '../../shared/workers/done-report';
import { heldNoticesText } from '../../shared/chat/held-notices';
import { replyText } from '../../shared/chat/chat-commands';
import { gatheredNotices, turnsOf, type Turn } from './chat-turns';

const asked = (text: string, at?: number): ChatEntry => ({ kind: 'user', text, images: [], at });
const said = (text: string, at?: number): ChatEntry => ({ kind: 'text', text, at });
const call = (name: string, extra: Partial<Extract<ChatEntry, { kind: 'tool' }>> = {}): ChatEntry =>
  ({ kind: 'tool', id: name, name, input: {}, result: { text: '', images: [], isError: false }, ...extra });
const job = (ended: string): JobResult => ({ id: '1', command: 'pnpm check', folder: '/p', ended, lines: null, log: null });
const notice = (text: string, at?: number): ChatEntry => ({ kind: 'notice', text, at });
const reported = doneReport('api-terminal-2', '2:1', 'idle\tcard\tbranch\t/p', false, 'Opened #12.');
const report = notice(reported);
const ask: PermissionAsk = { id: 'a', toolName: 'AskUserQuestion', input: {}, defaultToNo: false, suppressAlwaysAllowRule: false };

const turns = (entries: ChatEntry[]): Turn[] => turnsOf(entries, []) as Turn[];

describe('turnsOf', () => {
  it('splits a prompt, its work and main\'s last message into a turn', () => {
    const entries = [asked('land 12', 1000), said('Looking.', 2000), call('Bash'), call('Read'), call('Agent'), said('Landed #12.', 61_000)];
    expect(turns(entries)).toEqual([{
      kind: 'turn', opening: [entries[0]], work: entries.slice(1, 5), ending: [], last: entries[5],
      counts: { calls: 3, commands: 1, agents: 1, failed: 0 }, milliseconds: 60_000,
    }]);
  });

  it('starts a turn at each prompt', () => {
    const [first, second] = turns([asked('one'), said('One.'), asked('two'), said('Two.')]);
    expect([first.opening, first.last, second.opening, second.last]).toEqual([[asked('one')], said('One.'), [asked('two')], said('Two.')]);
  });

  it('opens a turn on a worker\'s notice, with the held notices that rode in before it', () => {
    const held = notice(heldNoticesText(['review started on #12']));
    const [before, woke] = turns([asked('start it'), said('Started.'), held, report, call('Bash'), said('#12 is in Review.')]);
    expect(before.last).toEqual(said('Started.'));
    expect(woke.opening).toEqual([held, report]);
    expect(woke.counts.commands).toBe(1);
  });

  it('opens a turn on a message Claude Code put in that starts one, and keeps thinking inside the turn', () => {
    const thinking: ChatEntry = { kind: 'event', title: 'Thinking', body: '' };
    const finished: ChatEntry = { kind: 'event', title: 'A background task finished', body: '', startsTurn: true };
    const [first, second] = turns([asked('go'), thinking, said('Going.'), finished, said('Done.')]);
    expect(first.work).toEqual([thinking]);
    expect(second.opening).toEqual([finished]);
  });

  it('keeps the notices a turn ends on out of the work, and no last message when main wrote none', () => {
    const [stopped] = turns([asked('go'), call('Bash', { result: null }), notice('Stopped.')]);
    expect(stopped.last).toBeNull();
    expect(stopped.work).toEqual([call('Bash', { result: null })]);
    expect(stopped.ending).toEqual([notice('Stopped.')]);
  });

  it('keeps main\'s earlier messages in the work and only the last as the last', () => {
    const [only] = turns([asked('go'), said('First.'), call('Edit'), said('Second.'), call('Bash')]);
    expect(only.last).toEqual(said('Second.'));
    expect(only.work).toEqual([said('First.'), call('Edit'), call('Bash')]);
  });

  it('joins prompts sent with nothing of main\'s between them into one opening', () => {
    expect(turns([asked('one'), asked('two'), said('Both.')])[0].opening).toEqual([asked('one'), asked('two')]);
  });

  it('gives what comes before any opening a turn with none', () => {
    expect(turns([said('Resumed.'), asked('go')])[0]).toMatchObject({ opening: [], last: said('Resumed.') });
  });

  it('counts a call that errored or whose job failed, never a cancelled or passed job', () => {
    const errored = call('Bash', { result: { text: 'no', images: [], isError: true } });
    const entries = [asked('go'), errored, call('Bash', { job: job('exit 2') }), call('Bash', { job: job('exit 0') }), call('Bash', { job: job('cancelled by you on the manager') })];
    expect(turns(entries)[0].counts).toEqual({ calls: 4, commands: 4, agents: 0, failed: 2 });
  });

  it('times a turn a worker\'s notice opened from when the notice came', () => {
    expect(turns([notice(reported, 1000), call('Bash'), said('Ok.', 5000)])[0].milliseconds).toBe(4000);
  });

  it('has no duration with fewer than two stamped entries', () => {
    expect(turns([report, call('Bash'), said('Ok.', 5000)])[0].milliseconds).toBeNull();
  });

  it('puts each open question after the turns as an item of its own', () => {
    expect(turnsOf([asked('go')], [ask]).map((item) => item.kind)).toEqual(['turn', 'ask']);
    expect(turnsOf([], [ask])).toEqual([{ kind: 'ask', ask }]);
  });
});

// The live stream as the session sends it: a turn it starts by itself on a background task's end
// carries no user message, only the task's notification and the new turn's init.
describe('turnsOf a live conversation a background task wakes', () => {
  const liveEntries = (messages: Record<string, unknown>[]): ChatEntry[] =>
    messages.reduce(applyMessage, applyEvent(EMPTY_TRANSCRIPT, { kind: 'prompt', content: [{ type: 'text', text: 'land 728' }], id: 'p' })).entries;
  const live = (messages: Record<string, unknown>[]): Turn[] => turns(liveEntries(messages));
  const init = { type: 'system', subtype: 'init' };
  const result = { type: 'result', subtype: 'success' };
  const reply = (text: string) => ({ type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'text', text }] } });
  const notified = (summary: string) => ({ type: 'system', subtype: 'task_notification', task_id: summary, status: 'completed', summary, output_file: '/tmp/out' });
  const bash = [
    { type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'tool_use', id: 'b', name: 'Bash', input: {} }] } },
    { type: 'user', parent_tool_use_id: null, message: { content: [{ type: 'tool_result', tool_use_id: 'b', content: 'MERGED' }] } },
  ];

  it('keeps the reply that ended a turn as that turn\'s last message, and the woken turn its own', () => {
    const entries = liveEntries([init, reply('A long reply.'), result, notified('pr land 728 finished'), init, ...bash, reply('Merged.'), result]);
    const [asked, woke] = turns(entries);
    expect(asked.last).toMatchObject({ text: 'A long reply.' });
    expect(asked.work).toEqual([]);
    expect(woke.opening).toMatchObject([{ kind: 'event', title: 'pr land 728 finished', startsTurn: true }]);
    expect(woke.last).toMatchObject({ text: 'Merged.' });
    expect(woke.counts.commands).toBe(1);
    expect([replyText(entries, 1), replyText(entries, 2)]).toEqual(['Merged.', 'A long reply.']);
  });

  it('opens one turn on several notifications that woke the session together', () => {
    const [, woke] = live([init, reply('Started both.'), result, notified('first'), notified('second'), init, reply('Both done.'), result]);
    expect(woke.opening.map((entry) => entry.kind === 'event' && entry.title)).toEqual(['first', 'second']);
    expect(woke.last).toMatchObject({ text: 'Both done.' });
  });

  it('opens a turn for each wake, one after another', () => {
    const [, first, second] = live([init, reply('Started.'), result, notified('first'), init, reply('One.'), result, notified('second'), init, reply('Two.'), result]);
    expect([first.last, second.last]).toMatchObject([{ text: 'One.' }, { text: 'Two.' }]);
    expect(second.opening).toMatchObject([{ title: 'second' }]);
  });
});

describe('gatheredNotices', () => {
  const held = notice(heldNoticesText(['review started on #12']));
  const second = notice(doneReport('api-terminal-3', '2:2', 'idle\tcard\tbranch\t/p', false, 'Opened #13.'));

  it('gathers the worker reports and held block that opened a turn together', () => {
    const [woke] = turns([held, report, second, call('Bash'), said('Both in Review.')]);
    expect(gatheredNotices(woke.opening)).toEqual([[held, report, second]]);
  });

  it('leaves a lone notice alone, and splits a run at a prompt between', () => {
    expect(gatheredNotices([report])).toEqual([]);
    expect(gatheredNotices([held, report, asked('and 14?'), second])).toEqual([[held, report]]);
  });
});
