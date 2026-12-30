import { describe, expect, it } from 'vitest';
import { channels } from '../app/channels';
import { APP_VERBS, BOARD_REQUEST, HELD_VERB } from '../board/board-cli';
import { keptInMemory } from '../testing/kept-state';
import { board } from '../../shared/board/test-board';
import { action, actionRequests, bind, registerActions, verbOf, type CardIdPorts } from './action';
import { cardActions, type CardActionsMain } from './card/card-actions';

// An action that answers with what it was given, so the test sees what each door handed it.
const echo = action<null, Record<string, unknown>, { output: string }>('card.echo', {
  words: ['id', 'column'],
  input: (raw) => (raw.id === 'no' ? { refused: 'not that one' } : raw),
  run: async (_ports, input) => ({ output: JSON.stringify(input) }),
});

const otherwise = async () => ({ ok: true, output: 'the session command' });

// An action that takes a card id in `id` and `after`, answering with what it was given.
const cardEcho = action<CardIdPorts, Record<string, unknown>, { output: string }>('card.echo', {
  words: ['id'],
  cardIds: ['id', 'after'],
  input: (raw) => raw,
  run: async (_ports, input) => ({ output: `${String(input.id)} ${String(input.after)}` }),
});

describe('a card id at an action', () => {
  const whole = '6392d997-1111-4222-8333-444455556666';

  it('is made whole against the project\'s board in every field the action names', async () => {
    const call = bind(cardEcho, { board: () => board([whole, 'zeta-card']) }).call;
    await expect(call({ projectPath: '/work/api', id: '6392d997', after: 'zeta' })).resolves.toEqual({ output: `${whole} zeta-card` });
    await expect(call({ projectPath: '/work/api', id: 'gone' })).resolves.toEqual({ output: 'gone undefined' });
  });

  it('refuses a prefix two cards start, and reads no board for a whole id or no project', async () => {
    await expect(bind(cardEcho, { board: () => board(['card', 'cart']) }).call({ projectPath: '/work/api', id: 'ca' }))
      .resolves.toMatchObject({ refused: expect.stringContaining('more than one') });
    const unread = bind(cardEcho, { board: () => { throw new Error('read'); } }).call;
    await expect(unread({ projectPath: '/work/api', id: whole, after: null })).resolves.toEqual({ output: `${whole} null` });
    await expect(unread({ id: 'ca' })).resolves.toEqual({ output: 'ca undefined' });
  });
});

describe('the action registry', () => {
  it('binds an action to its channel, with the screen as the user', async () => {
    const table = channels();
    registerActions(table, [bind(echo, null)]);
    expect(table.handled()).toEqual(['card:echo']);
    const answer = await table.invoke('local', 'card:echo', [{ projectPath: '/work/api', id: 'card', column: 'Done', source: 'command' }]);
    expect(JSON.parse((answer as { output: string }).output)).toEqual({ projectPath: '/work/api', id: 'card', column: 'Done', source: 'user' });
    await expect(table.invoke('local', 'card:echo', [{ id: 'no' }])).resolves.toEqual({ refused: 'not that one' });
  });

  it('binds the same action to its board verb, with the command as the source', async () => {
    const answer = actionRequests([{ ...bind(echo, null), name: 'card.move' }], otherwise);
    const reply = await answer({ directory: '/', args: [BOARD_REQUEST, 'move', '/work/api', 'card', 'Done'] });
    expect(reply.ok).toBe(true);
    expect(JSON.parse(reply.output)).toEqual({ projectPath: '/work/api', askedFrom: '/', id: 'card', column: 'Done', source: 'command' });
    await expect(answer({ directory: '/', args: [BOARD_REQUEST, 'move', '/work/api', 'card'] }))
      .resolves.toEqual({ ok: false, output: 'usage: board move <id> <column>' });
    await expect(answer({ directory: '/', args: [BOARD_REQUEST, 'move', '/work/api', 'no', 'Done'] }))
      .resolves.toEqual({ ok: false, output: 'not that one' });
    await expect(answer({ directory: '/', args: ['claim'] })).resolves.toEqual({ ok: true, output: 'the session command' });
  });

  // A project's main asks another project's main rather than shipping on its board (workers-decision-19).
  it('refuses a board request from a project\'s main for another project\'s board', async () => {
    const answer = actionRequests([{ ...bind(echo, null), name: 'card.move' }], otherwise);
    const asked = { directory: '/work/api', pane: '2:0', paneProject: '/work/api' };
    const reply = await answer({ ...asked, args: [BOARD_REQUEST, 'move', '/work/crm', 'card', 'Done'] });
    expect(reply.ok).toBe(false);
    expect(reply.output).toContain('/work/crm is another project\'s');
    expect((await answer({ ...asked, args: [BOARD_REQUEST, 'move', '/work/api', 'card', 'Done'] })).ok).toBe(true);
  });

  it('answers any main whether a run holds a card, as asking starts no work', async () => {
    const answer = actionRequests([{ ...bind(echo, null), name: 'card.held', words: ['id'], onlyAsks: true }], otherwise);
    const reply = await answer({ directory: '/work/api', pane: '2:0', paneProject: '/work/api', args: [BOARD_REQUEST, HELD_VERB, '/work/crm', 'card'] });
    expect(reply.ok).toBe(true);
  });

  it('reads an action\'s flags after its words, and refuses one it cannot read with the usage', async () => {
    const flagged = { ...bind(echo, null), name: 'card.ship', words: ['id'], flags: { first: 'switch', after: 'value' } } as const;
    const answer = actionRequests([flagged], otherwise);
    const reply = await answer({ directory: '/', args: [BOARD_REQUEST, 'ship', '/work/api', 'card', '--after=other', '--first'] });
    expect(JSON.parse(reply.output)).toEqual({ projectPath: '/work/api', askedFrom: '/', id: 'card', after: 'other', first: true, source: 'command' });
    await expect(answer({ directory: '/', args: [BOARD_REQUEST, 'ship', '/work/api', 'card', '--after'] }))
      .resolves.toEqual({ ok: false, output: '--after needs a value\nusage: board ship <id> [--first] [--after <after>]' });
    await expect(answer({ directory: '/', args: [BOARD_REQUEST, 'ship', '/work/api', '--first'] }))
      .resolves.toEqual({ ok: false, output: 'usage: board ship <id> [--first] [--after <after>]' });
  });

  it('runs the action before the call returns, so what it sets before its own first await is set', () => {
    let ran = false;
    const started = action<null, Record<string, unknown>, { output: string }>('pane.start', {
      words: [], input: (raw) => raw, run: async () => { ran = true; return { output: '' }; },
    });
    void bind(started, null).call({});
    expect(ran).toBe(true);
  });

  // What main serves, not a list beside it: the actions cardActions binds and the channels it registers. The
  // command asks for `comment` only as a worker in the sandbox, and writes any other itself; `held` it
  // asks before a move it writes itself.
  it('serves exactly the verbs the command asks for, and a channel only for card.move, card.run, card.stop and column.agree', () => {
    const table = channels();
    const { actions } = cardActions({ table, worktrees: () => [], columns: { kept: keptInMemory(), keptSeen: keptInMemory(), keptCounts: keptInMemory(), keptMoves: keptInMemory() } } as unknown as CardActionsMain);
    expect(actions.map((each) => verbOf(each.name))).toEqual([...APP_VERBS, 'comment', HELD_VERB]);
    expect(table.handled()).toEqual(['card:move', 'card:run', 'card:stop', 'column:agree']);
  });
});
