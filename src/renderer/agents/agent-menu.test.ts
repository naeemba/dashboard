import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AgentPick } from '../../shared/agents/agent-pick';
import type { ChoiceOption } from '../../shared/agents/agent-record';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import { agentMenu, continueQuestion, menuItems, menuRows, modelNamed, namedItem } from './agent-menu';

const agent = (id: string, more: Partial<WelcomeAgent> = {}): WelcomeAgent => ({
  id, name: id.toUpperCase(), state: 'ready', isSignedIn: false, isUntried: false, reason: null, signIn: `${id} login`, signInNote: null, install: `install ${id}`, installNote: null, needsModel: false, models: [], ...more,
});
const MODELS: ChoiceOption = { id: 'm', name: 'Model', category: 'model', type: 'choice', value: 'small', choices: [{ value: 'large', name: 'Large', description: 'Slow' }, { value: 'small', name: 'Small' }] };
const ONE = agent('one', { models: [{ id: 'large', goesTo: 'Sent to One' }] });
const TWO = agent('two', { needsModel: true, models: [{ id: 'host/big', goesTo: 'Sent to Host' }, { id: 'mine/own', goesTo: 'Through mine' }] });
const CHAT = { agent: 'one', models: MODELS };
const ON = { agent: 'one', model: 'small' };

describe('the menu of models', () => {
  it('looks as it did with one agent: its own models by their names, and no heading', () => {
    const rows = menuRows(menuItems([ONE, agent('two', { state: 'missing' })], CHAT), ON, '');
    expect(rows.map(({ name, detail, group }) => [name, detail, group])).toEqual([['Large', 'Slow', undefined], ['● Small', '', undefined]]);
  });

  it('groups them by agent, the chat\'s own first, with where the code goes', () => {
    const items = menuItems([TWO, ONE], CHAT);
    expect(menuRows(items, ON, '').map(({ name, detail, group }) => [group, name, detail])).toEqual([
      ['ONE', 'Large', 'Slow'], ['ONE', '● Small', ''], ['TWO', 'host/big', 'Sent to Host'], ['TWO', 'mine/own', 'Through mine'],
    ]);
    // A search keeps the groups together.
    expect(menuRows(items, ON, 'l').map(({ group }) => group)).toEqual(['ONE', 'ONE']);
    expect(namedItem(items, 'HOST/BIG')).toMatchObject({ agent: 'two', model: 'host/big' });
    expect(namedItem(items, 'gone')).toBeUndefined();
  });

  it('has the listed models of the chat\'s agent when that one has not said which it has', () => {
    expect(menuItems([TWO, ONE], { agent: 'one', models: undefined }).map(({ model }) => model)).toEqual(['large', 'host/big', 'mine/own']);
    expect(menuItems([], { agent: 'one', models: undefined })).toEqual([]);
  });

  it('says why an agent cannot be picked, and never offers one that needs a model without one', () => {
    const only = (more: Partial<WelcomeAgent>) => menuItems([agent('two', more)], CHAT).at(-1);
    expect(only({ state: 'looking' })?.why).toContain('not said yet');
    expect(only({ state: 'signed-out' })?.why).toContain('two login');
    expect(only({ state: 'cannot-start', reason: 'Too old' })?.why).toBe('Too old');
    expect(only({ needsModel: true })?.why).toContain('no model to choose from');
    expect(only({})).toMatchObject({ model: null, detail: 'On its own model' });
    expect(only({})?.why).toBeUndefined();
  });

  it.each([
    ['has models', { models: TWO.models }, 'Not tried yet. Through mine'],
    ['has one that names no provider', { models: [{ id: 'big', goesTo: '' }] }, 'Not tried yet'],
    ['has none', {}, 'Not tried yet. On its own model'],
    ['is signed out', { state: 'signed-out' }, 'Not tried yet. Not signed in. Run two login in a terminal'],
    ['is looked for', { state: 'looking' }, 'Not tried yet. Looking for its models…'],
    ['cannot start', { state: 'cannot-start' }, 'Not tried yet. Cannot start'],
  ] as [string, Partial<WelcomeAgent>, string][])('says of an agent nobody has tried that it is so, when it %s', (_, more, detail) => {
    expect(menuItems([agent('two', { ...more, isUntried: true })], CHAT).at(-1)?.detail).toBe(detail);
  });

  it('says that no agent has a model only once each has said which it has', () => {
    const looking = agent('two', { state: 'looking' });
    expect(modelNamed([ONE, looking], CHAT, 'host/big', false)).toContain('Try /model host/big again');
    expect(modelNamed([ONE, TWO], CHAT, 'host/big', false)).toMatchObject({ agent: 'two', model: 'host/big' });
    expect(modelNamed([ONE, TWO], CHAT, 'gone', false)).toContain('No agent here');
    // The chat's own: still starting, and up before the list has asked it.
    expect(modelNamed([ONE, TWO], { agent: null, models: undefined }, 'gone', true)).toContain('again in a moment');
    expect(modelNamed([agent('one', { state: 'looking' }), TWO], CHAT, 'gone', false)).toContain('No agent here');
  });

  it('asks before a chat goes on with another agent, saying where the code goes', () => {
    const [, big] = menuItems([ONE, TWO], { agent: 'one', models: undefined });
    expect(continueQuestion(big)).toMatch(/^Continue on TWO in a new chat\?.*host\/big: Sent to Host\.$/);
    expect(continueQuestion(menuItems([agent('two')], CHAT).at(-1)!)).toMatch(/stays as it is\.$/);
  });
});

describe('the menu while it is open', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function opened(answers: (WelcomeAgent[] | Error)[], on: AgentPick | null = null) {
    vi.useFakeTimers();
    const front = { hasFocus: () => true };
    vi.stubGlobal('document', front);
    let changes = 0;
    const failures: unknown[] = [];
    const read = vi.fn(async () => {
      const answer = answers.length > 1 ? answers.shift()! : answers[0];
      if (answer instanceof Error) throw answer;
      return answer;
    });
    const menu = agentMenu({ read, chat: { agent: null, models: undefined }, on, failed: (error) => failures.push(error) });
    const close = menu.sheet.watch!(() => { changes += 1; });
    return { menu, read, close, failures, front, changes: () => changes };
  }

  it('takes in each agent as it answers, and asks no more once it is closed', async () => {
    const { menu, read, close, changes } = opened([[agent('two', { state: 'looking' })], [TWO]]);
    await vi.advanceTimersByTimeAsync(0);
    expect(menu.sheet.rows('')).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(3000);
    const [first] = menu.sheet.rows('');
    expect(menu.item(first.choice)).toMatchObject({ model: 'host/big' });
    // Not drawn again for what is as it was.
    expect(changes()).toBe(2);
    close();
    const asked = read.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    expect(read).toHaveBeenCalledTimes(asked);
    expect(menu.item(undefined)).toBeUndefined();
  });

  it('has the row it opens on from the first, while the agent it is of has not answered', async () => {
    const { menu } = opened([[ONE, agent('two', { state: 'looking' })], [ONE, TWO]], { agent: 'two', model: 'mine/own' });
    const current = () => menu.sheet.rows('').find(({ choice }) => choice === menu.sheet.opensOn);
    await vi.advanceTimersByTimeAsync(0);
    expect(current()?.name).toBe('● TWO');
    expect(menu.item(current()?.choice)?.why).toContain('not said yet');
    await vi.advanceTimersByTimeAsync(1000);
    expect(current()?.name).toBe('● mine/own');
  });

  it('asks seldom with another window in front, as a look can start an agent', async () => {
    const { read, front } = opened([[TWO]]);
    front.hasFocus = () => false;
    await vi.advanceTimersByTimeAsync(14_000);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('says that it looks, and what went wrong', async () => {
    const { menu, failures } = opened([new Error('gone')]);
    const empty = menu.sheet.empty as () => string;
    expect(empty()).toContain('Looking');
    await vi.advanceTimersByTimeAsync(0);
    expect(empty()).toBe('No model matches.');
    expect(failures).toHaveLength(1);
  });
});
