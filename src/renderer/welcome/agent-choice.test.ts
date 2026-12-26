import { describe, expect, it } from 'vitest';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import { chosenAgent, commandOf, currentAgent, detailOf, modelOf, wayOn } from './agent-choice';

const agent = (id: string, state: WelcomeAgent['state'], needsModel = false): WelcomeAgent =>
  ({ id, name: id.toUpperCase(), state, needsModel, isSignedIn: false, isUntried: false, reason: null, signIn: '', signInNote: null, install: '', installNote: null, models: [] });
const PROFILE = { agent: 'two', model: 'a/b', level: 'go-ahead', sandbox: {} } as const;

describe('the agent that is chosen', () => {
  it('is the first ready one, and the first that is there while none is', () => {
    const idOf = (...agents: WelcomeAgent[]) => chosenAgent(agents, null, null)?.id;
    expect(idOf(agent('one', 'ready'), agent('two', 'ready'))).toBe('one');
    expect(idOf(agent('one', 'signed-out'), agent('two', 'ready'))).toBe('two');
    expect(idOf(agent('one', 'missing'), agent('two', 'looking'), agent('three', 'cannot-start'))).toBe('two');
    expect(idOf(agent('one', 'missing'))).toBeUndefined();
  });

  it('is what the person picked, then what their profile names, as long as it is there', () => {
    const agents = [agent('one', 'ready'), agent('two', 'signed-out'), agent('three', 'missing')];
    expect(chosenAgent(agents, 'one', PROFILE)?.id).toBe('one');
    expect(chosenAgent(agents, null, PROFILE)?.id).toBe('two');
    expect(chosenAgent(agents, 'three', null)?.id).toBe('one');
  });

  it('is one nobody has tried only when the person or their profile says so', () => {
    const untried = { ...agent('two', 'ready'), isUntried: true };
    expect(chosenAgent([agent('one', 'signed-out'), untried], null, null)?.id).toBe('one');
    expect(chosenAgent([untried], null, null)).toBeNull();
    expect(chosenAgent([untried], 'two', null)?.id).toBe('two');
    expect(chosenAgent([untried], null, PROFILE)?.id).toBe('two');
  });
});

describe('the way on from it', () => {
  it('is its models where it needs one, and never past them with it kept', () => {
    const wayOf = (state: WelcomeAgent['state'], needsModel: boolean) => wayOn(agent('one', state, needsModel)).way;
    expect([wayOf('ready', true), wayOf('looking', true), wayOf('signed-out', true), wayOf('cannot-start', true)]).toEqual(['models', 'models', 'go-on', 'go-on']);
    expect([wayOf('ready', false), wayOf('looking', false), wayOf('signed-out', false), wayOf('cannot-start', false)]).toEqual(['keep', 'keep', 'keep', 'go-on']);
    expect(wayOn(null)).toEqual({ way: 'go-on', text: 'Go on without one' });
    expect(wayOn(agent('one', 'ready')).text).toBe('Continue with ONE');
  });
});

describe('the row the keyboard is on', () => {
  it('is one not installed only while the arrows are on it, and the first where there is no agent', () => {
    const read = { agents: [agent('one', 'missing'), agent('two', 'ready')], profile: null };
    const idOf = (lookedAt: string | null) => currentAgent(read, null, lookedAt)?.id;
    expect([idOf(null), idOf('one'), idOf('two')]).toEqual(['two', 'one', 'two']);
    expect(currentAgent({ agents: [agent('one', 'missing')], profile: null }, null, null)?.id).toBe('one');
    expect(currentAgent({ agents: [], profile: null }, null, null)).toBeNull();
  });
});

describe('what a row says', () => {
  it('names the model picked, or the one the profile has for that agent', () => {
    const two = agent('two', 'ready', true);
    expect([modelOf(two, 'x/y', PROFILE), modelOf(two, null, PROFILE), modelOf(agent('one', 'ready'), null, PROFILE), modelOf(two, null, null)]).toEqual(['x/y', 'a/b', null, null]);
    expect([detailOf(two, 'x/y'), detailOf(two, null)]).toEqual(['Uses x/y', 'Found on this machine. You choose its model next']);
  });

  it('gives the reason of one that cannot start, and says ready to work only of one signed in', () => {
    expect(detailOf({ ...agent('one', 'cannot-start'), reason: 'It is too old' }, null)).toBe('It is too old');
    expect(detailOf(agent('one', 'signed-out', true), 'x/y')).toBe('Found on this machine');
    expect([true, false].map((isSignedIn) => detailOf({ ...agent('one', 'ready'), isSignedIn }, null))).toEqual(['Found on this machine, ready to work', 'Found on this machine']);
  });

  it('has the command to run: its install, or its sign-in unless it says who is signed in', () => {
    const commandIn = (state: WelcomeAgent['state'], isSignedIn = false) => commandOf({ ...agent('one', state), isSignedIn, install: 'install it', signIn: 'sign in' })?.command;
    expect([commandIn('missing'), commandIn('signed-out'), commandIn('ready'), commandIn('ready', true), commandIn('looking'), commandIn('cannot-start')])
      .toEqual(['install it', 'sign in', 'sign in', undefined, undefined, undefined]);
    expect(commandOf({ ...agent('one', 'missing'), installNote: 'It needs node.' })?.words).toBe('It needs node. Install it with this, then come back.');
  });
});
