import { sessionMessageText } from '../../shared/chat/session-message';
import { describe, expect, it } from 'vitest';
import { resultText } from '../../shared/jobs/job-result';
import { RESUME_TEXT } from './turn-failures';
import { LIMIT_RESUME_TEXT } from './usage-limit';
import { NO_CHOICE } from '../../shared/workers/worker-choice';
import { EDITOR_INDEX, PANEL_INDEX, terminalId } from '../../shared/panes/terminals';
import { ciWords, conflictedLine, conflictedWords, hookArguments, landedLine, landedWords, olderHookArguments, outsidePaneRefusal, parseSessionCommand, promptInputArguments, readsHookInput, refusedForItsWords, stopInputArguments, stopWaiting, toolInputArguments } from './session-cli';

describe('parseSessionCommand', () => {
  it('reads the two commands that take nothing', () => {
    expect(parseSessionCommand(['claim'])).toEqual({ ok: true, command: { kind: 'claim', project: null } });
    expect(parseSessionCommand(['list'])).toEqual({ ok: true, command: { kind: 'list', all: false, reports: false } });
  });

  it('reads claim --project and list --all, and refuses anything else after them', () => {
    expect(parseSessionCommand(['claim', '--project', 'new', 'crm'])).toEqual({ ok: true, command: { kind: 'claim', project: 'new crm' } });
    expect(parseSessionCommand(['list', '--all'])).toEqual({ ok: true, command: { kind: 'list', all: true, reports: false } });
    expect(parseSessionCommand(['list', '--reports', '--all'])).toEqual({ ok: true, command: { kind: 'list', all: true, reports: true } });
    expect(parseSessionCommand(['list', '--reports', '--reports'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['claim', '--project'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['claim', 'crm'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['claim', 'crm', '--project', 'new'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['claim', '--project', 'a', '--project', 'b'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['list', '--all', 'x'])).toMatchObject({ ok: false });
  });

  // The prompt comes in as one quoted word or several; either way it is what the worker is handed.
  it('reads a run, its prompt and where it runs', () => {
    expect(parseSessionCommand(['run', '2:3', 'fix', 'the', 'tests'])).toEqual({
      ok: true, command: { kind: 'run', id: '2:3', prompt: 'fix the tests', card: null, worktree: false, folder: null, as: null, choice: NO_CHOICE },
    });
    expect(parseSessionCommand(['run', '2:3', '--card', 'abc', 'work the card'])).toMatchObject({
      ok: true, command: { card: 'abc', worktree: false, prompt: 'work the card' },
    });
    expect(parseSessionCommand(['run', '2:3', '--worktree', 'rename it'])).toMatchObject({
      ok: true, command: { card: null, worktree: true },
    });
    expect(parseSessionCommand(['run', '2:3', '--in', '../api-mr174', 'review it'])).toMatchObject({
      ok: true, command: { card: null, worktree: false, folder: '../api-mr174', prompt: 'review it' },
    });
    expect(parseSessionCommand(['run', '2:3', '--card', 'abc', '--screen', 'work the card'])).toMatchObject({
      ok: true, command: { card: 'abc', as: 'screen', prompt: 'work the card' },
    });
  });

  // start is run with no pane: the pool claims one when it starts.
  it('reads a start with run\'s words, its project and its place in the queue', () => {
    expect(parseSessionCommand(['start', '--worktree', 'fix', 'it'])).toEqual({
      ok: true, command: { kind: 'start', prompt: 'fix it', card: null, worktree: true, folder: null, as: null, choice: NO_CHOICE, project: null, first: false, after: null },
    });
    expect(parseSessionCommand(['start', '--project', 'crm', '--first', '--after', 'abc', '--card', 'def', 'work it'])).toMatchObject({
      ok: true, command: { kind: 'start', project: 'crm', first: true, after: 'abc', card: 'def', prompt: 'work it' },
    });
    expect(parseSessionCommand(['start', '--after'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['start', '--first'])).toEqual({ ok: false, message: 'pane start needs a prompt for the worker' });
    // run takes neither: its pane is the one given.
    expect(parseSessionCommand(['run', '2:3', '--first', 'go'])).toMatchObject({ ok: false, message: expect.stringContaining('no --first here') });
  });

  // `pane start "fix the login" --card=6392d997` once ran in the project's main checkout, with the
  // flag in its prompt. Either spelling, anywhere among the words, and an unknown one is refused.
  it('reads every flag of run, start and claim as --name=value too', () => {
    expect(parseSessionCommand(['run', '2:3', 'fix the login', '--card=6392d997'])).toMatchObject({
      ok: true, command: { kind: 'run', card: '6392d997', prompt: 'fix the login' },
    });
    expect(parseSessionCommand(['run', '2:3', '--in=../api', 'review it'])).toMatchObject({ ok: true, command: { folder: '../api' } });
    expect(parseSessionCommand(['start', 'fix the login', '--project=crm', '--after=abc', '--card=def'])).toMatchObject({
      ok: true, command: { kind: 'start', project: 'crm', after: 'abc', card: 'def', prompt: 'fix the login' },
    });
    expect(parseSessionCommand(['start', '--card=', 'work it'])).toMatchObject({ ok: false, message: expect.stringContaining('--card needs the card id') });
    expect(parseSessionCommand(['claim', '--project=crm'])).toEqual({ ok: true, command: { kind: 'claim', project: 'crm' } });
    expect(parseSessionCommand(['run', '2:3', 'fix', '--crad', 'abc'])).toMatchObject({ ok: false, message: expect.stringContaining('no --crad here') });
    expect(parseSessionCommand(['start', '--agent', 'go'])).toMatchObject({ ok: true, command: { as: 'agent' } });
    expect(parseSessionCommand(['start', '--agent', '--terminal', 'go'])).toMatchObject({ ok: false, message: expect.stringContaining('only one of them') });
    expect(parseSessionCommand(['start', '--agent', '--mode', 'plan', 'go'])).toMatchObject({ ok: false, message: expect.stringContaining('takes no --model, --effort or --mode') });
    expect(parseSessionCommand(['start', '--screen', '--terminal', 'go'])).toMatchObject({ ok: false, message: expect.stringContaining('only one of them') });
  });

  it('reads the model, effort and mode a run or start is to run on, refusing an effort or mode not in their set', () => {
    expect(parseSessionCommand(['start', '--model', 'opus', '--effort=high', '--mode', 'plan', 'go'])).toMatchObject({
      ok: true, command: { kind: 'start', choice: { model: 'opus', effort: 'high', mode: 'plan' }, prompt: 'go' },
    });
    expect(parseSessionCommand(['run', '2:3', '--model', 'claude-sonnet-5-5', 'go'])).toMatchObject({
      ok: true, command: { choice: { model: 'claude-sonnet-5-5', effort: null, mode: null } },
    });
    expect(parseSessionCommand(['start', '--effort', 'huge', 'go'])).toEqual({ ok: false, message: 'huge is not an effort: one of low, medium, high, xhigh, max' });
    expect(parseSessionCommand(['run', '2:3', '--mode', 'yolo', 'go'])).toMatchObject({ ok: false, message: expect.stringContaining('not a permission mode: one of auto') });
  });

  it('reads queue and unqueue', () => {
    expect(parseSessionCommand(['queue'])).toEqual({ ok: true, command: { kind: 'queue', queueId: null } });
    expect(parseSessionCommand(['queue', 'q7'])).toEqual({ ok: true, command: { kind: 'queue', queueId: 'q7' } });
    expect(parseSessionCommand(['queue', 'q7', 'q8'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['unqueue', 'q7'])).toEqual({ ok: true, command: { kind: 'unqueue', queueId: 'q7' } });
    expect(parseSessionCommand(['unqueue'])).toMatchObject({ ok: false });
  });

  // Only what was asked for: which one a plain run gets is pane.dispatch's (paneKind).
  it('reads --screen and --terminal as asked for, and neither as the default\'s', () => {
    expect(parseSessionCommand(['run', '2:3', '--terminal', 'go'])).toMatchObject({ ok: true, command: { as: 'terminal', prompt: 'go' } });
    expect(parseSessionCommand(['run', '2:3', '--screen', 'go'])).toMatchObject({ ok: true, command: { as: 'screen', prompt: 'go' } });
    expect(parseSessionCommand(['run', '2:3', 'go'])).toMatchObject({ ok: true, command: { as: null } });
  });

  it('refuses --screen and --terminal together', () => {
    expect(parseSessionCommand(['run', '2:3', '--terminal', '--screen', 'go'])).toMatchObject({ ok: false });
  });

  it('refuses a run with no prompt, or with both places to run it', () => {
    expect(parseSessionCommand(['run', '2:3'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['run', '2:3', '--card'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['run', '2:3', '--card', 'abc', '--worktree', 'go'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['run', '2:3', '--in', '../api-mr174', '--worktree', 'go'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['run', '2:3', '--card', 'abc', '--in', '../api-mr174', 'go'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['run', '2:3', 'go', '--in'])).toMatchObject({ ok: false });
  });

  it('reads --from only beside --worktree, and only with a ref', () => {
    expect(parseSessionCommand(['start', '--worktree', '--from', 'gitlab/mr-241', 'review it'])).toMatchObject({ ok: true, command: { worktree: true, from: 'gitlab/mr-241' } });
    expect(parseSessionCommand(['run', '2:3', '--from', 'fix-login', 'go'])).toMatchObject({ ok: false, message: expect.stringContaining('--worktree') });
    expect(parseSessionCommand(['run', '2:3', '--worktree', '--from= ', 'go'])).toMatchObject({ ok: false, message: '--from needs a branch or a commit' });
  });

  it('reads --name, trimmed, and refuses a blank one', () => {
    expect(parseSessionCommand(['start', '--name', ' cache study ', 'research the cache'])).toMatchObject({ ok: true, command: { name: 'cache study', prompt: 'research the cache' } });
    expect(parseSessionCommand(['run', '2:3', 'go'])).not.toHaveProperty('command.name');
    expect(parseSessionCommand(['run', '2:3', '--name= ', 'go'])).toMatchObject({ ok: false, message: expect.stringContaining('--name') });
    // Not blank, but nothing a label can print: a bell, a zero-width space.
    for (const name of ['\u0007', '\u200B']) expect(parseSessionCommand(['run', '2:3', `--name=${name}`, 'go'])).toMatchObject({ ok: false, message: expect.stringContaining('--name') });
  });

  // The editor is numbered below the terminals, and nothing here is for it.
  it('takes only a terminal id', () => {
    expect(parseSessionCommand(['release', '2:3'])).toEqual({ ok: true, command: { kind: 'release', id: '2:3' } });
    expect(parseSessionCommand(['finish', '2:3'])).toEqual({ ok: true, command: { kind: 'finish', id: '2:3' } });
    expect(parseSessionCommand(['finish'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['release', '2:-1'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['release'])).toMatchObject({ ok: false });
  });

  it('reads the three things a worker\'s hooks report and nothing else', () => {
    expect(parseSessionCommand(['notify', '2:3', 'blocked'])).toEqual({ ok: true, command: { kind: 'notify', id: '2:3', state: 'blocked' } });
    expect(parseSessionCommand(['notify', '2:3', 'running'])).toEqual({ ok: true, command: { kind: 'notify', id: '2:3', state: 'running' } });
    expect(parseSessionCommand(['notify', '2:3', 'finished'])).toMatchObject({ ok: false });
  });

  it('reads what a done waits on, and refuses it on any other state or spelled any other way', () => {
    expect(parseSessionCommand(['notify', '2:3', 'done', '--background', '2', '--scheduled', '0'])).toEqual({
      ok: true, command: { kind: 'notify', id: '2:3', state: 'done', waiting: { background: 2, scheduled: 0 } },
    });
    expect(parseSessionCommand(['notify', '2:3', 'running', '--background', '0', '--scheduled', '0'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['notify', '2:3', 'done', '--background', '2'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['notify', '2:3', 'done', '--background', 'two', '--scheduled', '0'])).toMatchObject({ ok: false });
  });

  it('reads a done\'s last message and a running\'s prompt source, each only on its own state', () => {
    expect(parseSessionCommand(['notify', '2:3', 'done', '--background', '0', '--scheduled', '0', '--last-message', 'Opened #12.'])).toEqual({
      ok: true, command: { kind: 'notify', id: '2:3', state: 'done', waiting: { background: 0, scheduled: 0 }, told: { lastMessage: 'Opened #12.' } },
    });
    expect(parseSessionCommand(['notify', '2:3', 'running', '--prompt-source', 'user'])).toEqual({
      ok: true, command: { kind: 'notify', id: '2:3', state: 'running', told: { promptSource: 'user' } },
    });
    expect(parseSessionCommand(['notify', '2:3', 'running', '--prompt-source', 'user', '--handed', 'yes'])).toEqual({
      ok: true, command: { kind: 'notify', id: '2:3', state: 'running', told: { promptSource: 'user', handed: true } },
    });
    expect(parseSessionCommand(['notify', '2:3', 'running', '--last-message', 'x'])).toEqual({ ok: true, command: { kind: 'notify', id: '2:3', state: 'running' } });
    expect(parseSessionCommand(['notify', '2:3', 'done', '--last-message'])).toMatchObject({ ok: false });
    // A flag a later build's hook grows is read past.
    expect(parseSessionCommand(['notify', '2:3', 'done', '--mood', 'calm'])).toEqual({ ok: true, command: { kind: 'notify', id: '2:3', state: 'done' } });
  });

  it('reads report as a pane id', () => {
    expect(parseSessionCommand(['report', '2:3'])).toEqual({ ok: true, command: { kind: 'report', id: '2:3' } });
    expect(parseSessionCommand(['report'])).toMatchObject({ ok: false });
  });

  it('reads landed as a branch or a card, and refuses anything else', () => {
    expect(parseSessionCommand(['landed', '--branch', 'fix-it'])).toEqual({ ok: true, command: { kind: 'landed', by: 'branch', name: 'fix-it', from: null } });
    expect(parseSessionCommand(['landed', '--card', 'card-1', '--from', '2:1'])).toEqual({ ok: true, command: { kind: 'landed', by: 'card', name: 'card-1', from: '2:1' } });
    for (const words of [['landed'], ['landed', '--branch'], ['landed', 'fix-it'], ['landed', '--card', 'card-1', 'more'], ['landed', '--card', 'card-1', '--from', 'x']]) {
      expect(parseSessionCommand(words)).toMatchObject({ ok: false });
    }
  });
  it('answers nothing, or a word it does not know, with what it takes', () => {
    expect(parseSessionCommand([])).toMatchObject({ ok: false, message: expect.stringContaining('pane claim') });
    expect(parseSessionCommand(['spawn'])).toMatchObject({ ok: false, message: expect.stringMatching(/^no such command: spawn/) });
  });

  it('reads send as the pane and everything after it as the text, and refuses no text', () => {
    expect(parseSessionCommand(['send', '2:3', 'run', 'the', 'tests'])).toEqual({ ok: true, command: { kind: 'send', id: '2:3', text: 'run the tests' } });
    expect(parseSessionCommand(['send', '2:3'])).toEqual({ ok: false, message: 'pane send needs the text to type' });
    expect(parseSessionCommand(['send', 'crm', 'hi']).ok).toBe(false);
  });

  it('reads model as the pane and the name after it, and refuses no name', () => {
    expect(parseSessionCommand(['model', '2:3', 'opus'])).toEqual({ ok: true, command: { kind: 'model', id: '2:3', name: 'opus' } });
    expect(parseSessionCommand(['model', '2:3'])).toEqual({ ok: false, message: 'pane model needs the model\'s name or alias, like opus' });
  });
});

describe('stopInputArguments', () => {
  // Trimmed from a real Stop hook input, Claude Code 2.1.318, with a background shell still running.
  const input = JSON.stringify({
    session_id: '4d756708', hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: 'started',
    background_tasks: [{ id: 'bsil5xrlv', type: 'shell', status: 'running', description: 'Run sleep 25', command: 'sleep 25' }],
    session_crons: [],
  });

  it('is read only the way each hook spells it', () => {
    expect(readsHookInput(['notify', '2:3', 'done', '--stop-input'])).toBe(true);
    expect(readsHookInput(['notify', '2:3', 'running', '--prompt-input'])).toBe(true);
    expect(readsHookInput(['notify', '2:3', 'running', '--stop-input'])).toBe(false);
    expect(readsHookInput(['notify', '2:3', 'done'])).toBe(false);
    expect(readsHookInput(['failed', '2:3', '--project', '/work/api', '--failure-input'])).toBe(true);
    expect(readsHookInput(['failed', '2:3', '--failure-input'])).toBe(false);
  });

  it('counts what the session still waits on, and sends its last message', () => {
    expect(stopInputArguments(input)).toEqual(['--background', '1', '--scheduled', '0', '--tasks', 'sleep 25', '--shells', '1', '--last-message', 'started']);
    // A task is named by its command, else its description, one line; one with neither is counted only.
    expect(stopWaiting({ background_tasks: [{ command: 'pnpm  dev\n' }, { description: 'Review loop' }, {}], session_crons: [{}] }))
      .toEqual({ background: 3, scheduled: 1, tasks: ['pnpm dev', 'Review loop'] });
    expect(stopWaiting({ background_tasks: [{}], session_crons: [] })).toEqual({ background: 1, scheduled: 0 });
  });

  // What the watchdog reads of a pause, carried through the command's words (watchdog.ts).
  it('sends the shell and workflow tasks and the transcript, and reads them back', () => {
    const stop = JSON.stringify({
      hook_event_name: 'Stop', transcript_path: '/t/s.jsonl', session_crons: [],
      background_tasks: [{ id: 'b1', type: 'shell', command: 'pnpm check' }, { id: 'm1', type: 'monitor', description: 'tail' }, { id: 'w7', type: 'workflow', description: 'review' }, { id: 'a1', type: 'subagent', description: 'look' }],
    });
    const sent = ['notify', '2:3', 'done', ...stopInputArguments(stop)];
    expect(parseSessionCommand(sent)).toEqual({ ok: true, command: { kind: 'notify', id: '2:3', state: 'done', waiting: {
      background: 4, scheduled: 0, tasks: ['pnpm check', 'tail', 'review', 'look'], shells: 2, workflows: ['w7'],
    }, told: { transcript: '/t/s.jsonl' } } });
  });

  it('sends who put a prompt in', () => {
    expect(promptInputArguments(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'hi', source: 'user' }))).toEqual(['--prompt-source', 'user']);
    expect(promptInputArguments(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: 'hi' }))).toEqual([]);
    const handed = 'fix it\n\nSendMessage to main-api when done, saying what you did.';
    expect(promptInputArguments(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: handed, source: 'sdk' })))
      .toEqual(['--prompt-source', 'sdk', '--handed', 'yes']);
    // Another session's message is nobody typing.
    expect(promptInputArguments(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: sessionMessageText('main-web', 'hi'), source: 'user' })))
      .toEqual(['--prompt-source', 'user', '--handed', 'yes']);
    const asked = 'The Dashboard app asks: you ended your turn still holding these browser tabs.';
    const sent = ['notify', '2:3', 'running', ...promptInputArguments(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: asked, source: 'sdk' }))];
    expect(sent).toEqual(['notify', '2:3', 'running', '--prompt-source', 'sdk', '--app-asks', 'yes']);
    expect(parseSessionCommand(sent)).toEqual({
      ok: true, command: { kind: 'notify', id: '2:3', state: 'running', told: { promptSource: 'sdk', appAsks: true } },
    });
  });

  it('says that the app wrote a job\'s result, though its source reads as the person', () => {
    const prompt = resultText({ id: 'j7', command: 'pnpm test', folder: '/work/api', log: '/l/j7.log', startedAt: '2026-12-01T10:00:00.000Z', endedAt: '2026-12-01T10:00:58.000Z', exitCode: 0 }, ['ok']);
    const sent = ['notify', '2:3', 'running', ...promptInputArguments(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt, source: 'user' }))];
    expect(parseSessionCommand(sent)).toEqual({
      ok: true, command: { kind: 'notify', id: '2:3', state: 'running', told: { promptSource: 'user', appWrote: true } },
    });
  });

  it.each([RESUME_TEXT, LIMIT_RESUME_TEXT])('does not say that the app wrote `%s`, which the person can type too', (prompt) => {
    expect(promptInputArguments(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt, source: 'user' }))).toEqual(['--prompt-source', 'user']);
  });

  it('sends the call a tool hook starts or ends, and a notify the parser takes', () => {
    const started = JSON.stringify({
      hook_event_name: 'PreToolUse', tool_use_id: 'toolu_1', tool_name: 'Bash',
      tool_input: { command: 'pnpm check', description: '  Run the\n checks  ' },
    });
    expect(readsHookInput(['notify', '2:3', 'running', '--tool-input'])).toBe(true);
    const sent = hookArguments(['notify', '2:3', 'running', '--tool-input'], started);
    expect(sent).toEqual(['notify', '2:3', 'running', '--tool-started', 'toolu_1', '--tool', 'Bash', '--tool-about', 'Run the checks']);
    expect(parseSessionCommand(sent)).toEqual({
      ok: true, command: { kind: 'notify', id: '2:3', state: 'running', told: { toolStarted: { id: 'toolu_1', name: 'Bash', about: 'Run the checks' } } },
    });
    // A call with no description says its command; one with neither says nothing.
    expect(toolInputArguments(JSON.stringify({ hook_event_name: 'PreToolUse', tool_use_id: 'toolu_2', tool_name: 'Bash', tool_input: { command: 'sleep 9' } })))
      .toEqual(['--tool-started', 'toolu_2', '--tool', 'Bash', '--tool-about', 'sleep 9']);
    expect(toolInputArguments(JSON.stringify({ hook_event_name: 'PreToolUse', tool_use_id: 'toolu_3', tool_name: 'Read', tool_input: { file_path: '/a' } })))
      .toEqual(['--tool-started', 'toolu_3', '--tool', 'Read', '--tool-about', '']);
    const ended = ['notify', '2:3', 'running', ...toolInputArguments(JSON.stringify({ hook_event_name: 'PostToolUseFailure', tool_use_id: 'toolu_1', tool_name: 'Bash' }))];
    expect(parseSessionCommand(ended)).toEqual({ ok: true, command: { kind: 'notify', id: '2:3', state: 'running', told: { toolEnded: 'toolu_1' } } });
    expect(toolInputArguments('not json')).toEqual([]);
    expect(toolInputArguments(JSON.stringify({ hook_event_name: 'PreToolUse', tool_use_id: 'toolu_4', tool_name: 'Bash', tool_input: 'odd' })))
      .toEqual(['--tool-started', 'toolu_4', '--tool', 'Bash', '--tool-about', '']);
    // Words naming a call with no tool, or a call on any state but running, are read past.
    expect(parseSessionCommand(['notify', '2:3', 'running', '--tool-started', 'toolu_1'])).toEqual({ ok: true, command: { kind: 'notify', id: '2:3', state: 'running' } });
    expect(parseSessionCommand(['notify', '2:3', 'blocked', '--tool-ended', 'toolu_1'])).toEqual({ ok: true, command: { kind: 'notify', id: '2:3', state: 'blocked' } });
    // An app from before the tool flags is sent the bare running.
    expect(olderHookArguments(sent)).toEqual(['notify', '2:3', 'running']);
  });

  it('sends a long report whole, so `pane report` can answer all of it', () => {
    const report = `Outcome: opened #12.\n${'x'.repeat(9000)}`;
    expect(stopInputArguments(JSON.stringify({ last_assistant_message: report }))).toEqual(['--last-message', report]);
  });

  it('sends nothing for input from an older Claude Code, or none that parses', () => {
    expect(stopInputArguments(JSON.stringify({ hook_event_name: 'Stop', background_tasks: [] }))).toEqual([]);
    expect(stopInputArguments('')).toEqual([]);
    expect(stopInputArguments('null')).toEqual([]);
  });

  it('sends the app the counts in place of the flag, and a notify the parser takes', () => {
    const sent = hookArguments(['notify', '2:3', 'done', '--stop-input'], input);
    expect(sent).toEqual(['notify', '2:3', 'done', '--background', '1', '--scheduled', '0', '--tasks', 'sleep 25', '--shells', '1', '--last-message', 'started']);
    expect(parseSessionCommand(sent)).toMatchObject({ ok: true, command: { waiting: { background: 1, scheduled: 0, tasks: ['sleep 25'] } } });
    // An app from before the names is sent the counts alone.
    expect(olderHookArguments(sent)).toEqual(['notify', '2:3', 'done', '--background', '1', '--scheduled', '0']);
    expect(hookArguments(['notify', '2:3', 'done', '--stop-input'], undefined)).toEqual(['notify', '2:3', 'done']);
    expect(hookArguments(['list', '--all'], undefined)).toEqual(['list', '--all']);
    // A StopFailure hook's: the error type, `unknown` when its input names none.
    const head = ['failed', '2:3', '--project', '/work/api'];
    const failure = [...head, '--failure-input'];
    expect(hookArguments(failure, JSON.stringify({ hook_event_name: 'StopFailure', error: 'server_error' }))).toEqual([...head, '--error', 'server_error']);
    expect(hookArguments(failure, undefined)).toEqual([...head, '--error', 'unknown']);
    expect(hookArguments(failure, 'not json')).toEqual([...head, '--error', 'unknown']);
    expect(parseSessionCommand([...head, '--error', 'overloaded'])).toEqual({ ok: true, command: { kind: 'failed', id: '2:3', project: '/work/api', error: 'overloaded' } });
    expect(parseSessionCommand(['failed', '2:3', '--error', 'overloaded']).ok).toBe(false);
    expect(parseSessionCommand(['failed', '2:3', '--project', '', '--error', 'overloaded']).ok).toBe(false);
    expect(parseSessionCommand(['failed', 'nine', '--project', '/work/api', '--error', 'overloaded']).ok).toBe(false);
  });

  // An app from before the last message is still sent the counts, which turn the pane.
  it('drops the words an older app refuses, and keeps the rest', () => {
    expect(olderHookArguments(['notify', '2:3', 'done', '--background', '1', '--scheduled', '0', '--last-message', 'started']))
      .toEqual(['notify', '2:3', 'done', '--background', '1', '--scheduled', '0']);
    expect(olderHookArguments(['notify', '2:3', 'running', '--prompt-source', 'user', '--handed', 'yes'])).toEqual(['notify', '2:3', 'running']);
    expect(olderHookArguments(['send', '2:3', '--last-message'])).toEqual(['send', '2:3', '--last-message']);
  });

  it('sends a notify again in older words only for a refusal of its words, and only when they differ', () => {
    const grown = ['notify', '2:3', 'done', '--last-message', 'started'];
    const older = olderHookArguments(grown);
    const refusal = parseSessionCommand(['notify', '2:3', 'done', '--background', 'two', '--scheduled', '0']);
    const wordsRefused = { ok: false, output: refusal.ok ? '' : refusal.message };
    // This build's spelling and the one before.
    expect(refusedForItsWords(wordsRefused, grown, older)).toBe(true);
    expect(refusedForItsWords({ ok: false, output: 'session notify takes nothing after its state, except --stop-input after done' }, grown, older)).toBe(true);
    expect(refusedForItsWords(wordsRefused, older, older)).toBe(false);
    expect(refusedForItsWords({ ok: false, output: '2:3 is not open' }, grown, older)).toBe(false);
    expect(refusedForItsWords({ ok: true, output: '' }, grown, older)).toBe(false);
  });

  it('sends a failed again in older words when an app from before the usage limit refuses them', () => {
    const grown = ['failed', '2:3', '--project', '/work/api', '--error', 'rate_limit', '--limit', LIMIT_LINE, '--resets', '1796385600000'];
    const older = olderHookArguments(grown);
    expect(older).toEqual(grown.slice(0, 6));
    // What the build before this one refused them with.
    const refusal = { ok: false, output: 'pane failed takes --project <folder> --error <type> [--limit <line>] after its id' };
    expect(refusedForItsWords(refusal, grown, older)).toBe(true);
  });
});

// The usage limit a StopFailure hook reads for the app (usage-limit.ts).
const LIMIT_LINE = "You've hit your 5-hour limit · resets 4:40pm (Asia/Tehran)";
describe('a failed turn\'s usage limit', () => {
  const given = ['failed', '2:1', '--project', '/work/api', '--failure-input'];
  const now = Date.UTC(2026, 11, 15, 12, 43, 42);
  // The entry's own reset, a minute off the line's, so the two are told apart.
  const resetsAt = Date.UTC(2026, 11, 15, 13, 11);
  const entry = (error: string, at: number) => JSON.stringify({
    error, isApiErrorMessage: true, timestamp: new Date(at).toISOString(),
    apiErrorParams: { rate_limit_info: { resetsAt: resetsAt / 1000, rateLimitType: 'five_hour' } },
    message: { content: [{ type: 'text', text: LIMIT_LINE }] },
  });
  const words = (input: Record<string, unknown>, transcript = '') => hookArguments(given, JSON.stringify(input), () => transcript, now).slice(6);

  const readOff = Date.UTC(2026, 11, 15, 13, 10);

  it('carries the line from the input\'s last message or details, and the reset and window from a fresh entry', () => {
    expect(words({ error: 'rate_limit', last_assistant_message: LIMIT_LINE })).toEqual(['--limit', LIMIT_LINE, '--resets', String(readOff)]);
    expect(words({ error: 'rate_limit', error_details: LIMIT_LINE })).toEqual(['--limit', LIMIT_LINE, '--resets', String(readOff)]);
    expect(words({ error: 'rate_limit', error_details: LIMIT_LINE.replace('Asia/Tehran', 'Mars/Olympus') })).toHaveLength(2);
    expect(words({ error: 'rate_limit', transcript_path: '/t.jsonl' }, `{"type":"user"}\n${entry('rate_limit', now - 5_000)}\n`))
      .toEqual(['--limit', LIMIT_LINE, '--resets', String(resetsAt), '--window', 'five_hour']);
  });

  it('carries nothing for another error, or a transcript whose limit is an old one', () => {
    // Before, a 500 read the transcript's last limit line, and a weekly one from days ago held the queue for a year.
    expect(words({ error: 'server_error', last_assistant_message: 'API Error: 500', transcript_path: '/t.jsonl' }, entry('rate_limit', now - 5_000))).toEqual([]);
    expect(words({ error: 'rate_limit', transcript_path: '/t.jsonl' }, entry('rate_limit', now - 12 * 24 * 3_600_000))).toEqual([]);
  });

  it('parses the limit, its reset and window, reads past a flag it does not know, and refuses words out of shape', () => {
    const head = ['failed', '2:1', '--project', '/work/api', '--error', 'rate_limit'];
    const failed = (limit?: object) => ({ ok: true, command: { kind: 'failed', id: '2:1', project: '/work/api', error: 'rate_limit', ...(limit && { limit }) } });
    expect(parseSessionCommand([...head, '--limit', LIMIT_LINE])).toEqual(failed({ line: LIMIT_LINE }));
    expect(parseSessionCommand([...head, '--limit', LIMIT_LINE, '--resets', '1796385600000', '--window', 'five_hour', '--later', 'x']))
      .toEqual(failed({ line: LIMIT_LINE, resetsAt: 1796385600000, window: 'five_hour' }));
    for (const refused of [
      [...head, '--limit'],
      [...head, '--limit', ''],
      [...head, '--limit', LIMIT_LINE, 'extra'],
      [...head, '--limit', LIMIT_LINE, '--resets', 'soon'],
      [...head, '--resets', '1796385600000'],
      ['failed', '2:1', '--error', 'rate_limit', '--project', '/work/api'],
    ]) expect(parseSessionCommand(refused).ok).toBe(false);
  });
});

describe('outsidePaneRefusal', () => {
  // A plain terminal has no project of its own: claiming in the folder it stands in would be a guess.
  it('refuses a claim that names no project, and lets everything that names its target through', () => {
    expect(outsidePaneRefusal({ kind: 'claim', project: null })).toContain('--project');
    expect(outsidePaneRefusal({ kind: 'claim', project: 'crm' })).toBeNull();
    expect(outsidePaneRefusal({ kind: 'send', id: '2:3', text: 'hi' })).toBeNull();
    expect(outsidePaneRefusal({ kind: 'conflicted', branch: 'fix-it', pullRequest: '12', from: null })).toContain('outside a Dashboard pane');
    expect(outsidePaneRefusal({ kind: 'list', all: true, reports: false })).toBeNull();
  });

  it('refuses landed, which no main outside a pane asks', () => {
    expect(outsidePaneRefusal({ kind: 'landed', by: 'branch', name: 'fix-it', from: null })).not.toBeNull();
  });
});

describe('a CI wait from pr wait and pr land', () => {
  // Main's chat has no pane of its own, and a plain terminal none at all: neither asks the pool.
  it('asks from the pane it ran in, and nothing outside one', () => {
    expect(ciWords('wait', '2:1', 41)).toEqual(['ci', '2:1', 'wait', '41']);
    expect(ciWords('resume', undefined, 41)).toBeNull();
    expect(ciWords('resume', 'nonsense', 41)).toBeNull();
  });

  it('reads the words back as the pane\'s', () => {
    expect(parseSessionCommand(['ci', '2:1', 'wait', '41'])).toEqual({ ok: true, command: { kind: 'ci-wait', id: '2:1', pid: 41 } });
    expect(parseSessionCommand(['ci', '2:1', 'resume', '41'])).toEqual({ ok: true, command: { kind: 'ci-resume', id: '2:1', pid: 41 } });
    expect(parseSessionCommand(['ci', '2:1', 'wait'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['ci', '2:1', 'wait', '0'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['ci', '2:1'])).toMatchObject({ ok: false });
    expect(parseSessionCommand(['ci'])).toMatchObject({ ok: false });
  });
});

describe('landed from a command', () => {
  it('names the pane it ran in, when there is one', () => {
    expect(landedWords('branch', 'fix-it', '2:1')).toEqual(['landed', '--branch', 'fix-it', '--from', '2:1']);
    expect(landedWords('card', 'card-1', undefined)).toEqual(['landed', '--card', 'card-1']);
  });

  it('prints the app\'s lines, or the first line of why no worker was released', () => {
    expect(landedLine({ ok: true, output: 'released 2:1' })).toBe('released 2:1');
    expect(landedLine({ ok: true, output: '' })).toBe('');
    expect(landedLine({ ok: false, output: 'no such command: landed\n\npane — the Dashboard panes' })).toBe('no worker released: no such command: landed');
  });
});

describe('conflictedWords', () => {
  it('asks from the land\'s pane when there is one, and parses back', () => {
    expect(conflictedWords('fix-it', '12', '2:0')).toEqual(['conflicted', 'fix-it', '12', '--from', '2:0']);
    expect(parseSessionCommand(conflictedWords('fix-it', '12', undefined))).toEqual({ ok: true, command: { kind: 'conflicted', branch: 'fix-it', pullRequest: '12', from: null } });
  });

  it('is taken from the terminal panel, as landed is, and never from the editor', () => {
    const panel = terminalId(2, PANEL_INDEX);
    expect(parseSessionCommand(conflictedWords('fix-it', '12', panel))).toMatchObject({ ok: true, command: { from: panel } });
    expect(parseSessionCommand(landedWords('branch', 'fix-it', panel))).toMatchObject({ ok: true, command: { from: panel } });
    expect(parseSessionCommand(landedWords('card', 'card-1', terminalId(2, EDITOR_INDEX)))).toMatchObject({ ok: false });
  });

  // Handed only when the app named an agent: an empty answer or an older app's refusal waits on no push.
  it('reads the app\'s answer as handed, nobody on the branch, or refused', () => {
    expect(conflictedLine({ ok: true, output: 'asked 2:1 to resolve the conflict on 12' })).toEqual({ handed: true, line: 'asked 2:1 to resolve the conflict on 12' });
    expect(conflictedLine({ ok: true, output: '' })).toEqual({ handed: false, line: '' });
    expect(conflictedLine({ ok: false, output: 'no such command: conflicted\n\npane — the Dashboard panes' })).toEqual({ handed: false, line: 'conflict not handed on: no such command: conflicted' });
  });
});
