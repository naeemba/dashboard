import { describe, expect, it } from 'vitest';
import type { WelcomeAgent } from '../../shared/welcome/welcome';
import { chosenAgent, isKept, wayOn } from './agent-choice';

const agent = (id: string, state: WelcomeAgent['state'], needsModel = false): WelcomeAgent =>
  ({ id, name: id.toUpperCase(), state, needsModel, isSignedIn: false, reason: null, signIn: '', install: '', installNote: null, models: [] });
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
});

describe('the way on from it', () => {
  it('is its models where it needs one, and never past them with it kept', () => {
    const wayOf = (state: WelcomeAgent['state'], needsModel: boolean) => wayOn(agent('one', state, needsModel)).way;
    expect([wayOf('ready', true), wayOf('looking', true), wayOf('signed-out', true), wayOf('cannot-start', true)]).toEqual(['models', 'models', 'go-on', 'go-on']);
    expect([wayOf('ready', false), wayOf('looking', false), wayOf('signed-out', false), wayOf('cannot-start', false)]).toEqual(['keep', 'keep', 'keep', 'go-on']);
    expect(wayOn(null)).toEqual({ way: 'go-on', text: 'Go on without one' });
    expect(wayOn(agent('one', 'ready')).text).toBe('Continue with ONE');
  });

  it('writes nothing the profile says already', () => {
    expect([isKept(PROFILE, 'two', null), isKept(PROFILE, 'two', 'a/b'), isKept(PROFILE, 'two', 'a/c'), isKept(PROFILE, 'one', null), isKept(null, 'two', null)])
      .toEqual([true, true, false, false, false]);
  });
});
