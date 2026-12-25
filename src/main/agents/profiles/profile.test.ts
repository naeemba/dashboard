import { describe, expect, it } from 'vitest';
import { readChoices } from './profile';

const read = (profiles: unknown, rules: unknown = {}) => readChoices('settings.json', { profiles, rules });

describe('the profiles and rules as written', () => {
  it('reads every field', () => {
    const fields = { agent: 'one', model: 'small', effort: 'low', level: 'read-only', sandbox: { docker: true, internet: ['example.com'] }, second: 'other' };
    const { profiles, rules, mistakes } = read({ quick: fields }, { worker: 'quick' });
    expect(profiles.get('quick')).toEqual({ name: 'quick', ...fields });
    expect([...rules]).toEqual([['worker', 'quick']]);
    expect(mistakes).toEqual([]);
  });

  it('needs only the agent, and then goes ahead in the sandbox', () => {
    expect(read({ plain: { agent: 'one', model: null } }).profiles.get('plain'))
      .toEqual({ name: 'plain', agent: 'one', model: null, effort: null, level: 'go-ahead', sandbox: {}, second: null });
  });

  it.each([
    [{}, 'it names no agent'],
    ['one', 'it must be a set of fields'],
    [{ agent: 7 }, 'agent must be a name'],
    [{ agent: 'one', modle: 'small' }, 'there is no field "modle" (it takes agent, model, effort, level, sandbox, second)'],
    [{ agent: 'one', model: ' ' }, 'model must be a name'],
    [{ agent: 'one', level: 'yolo' }, 'level must be one of ask, go-ahead, read-only'],
    [{ agent: 'one', second: 'bad' }, 'its second choice is itself'],
    [{ agent: 'one', sandbox: true }, 'sandbox must be a set of switches'],
    [{ agent: 'one', sandbox: { docker: 'yes' } }, 'sandbox docker must be true or false'],
    [{ agent: 'one', sandbox: { internet: false } }, 'sandbox internet must be "open" or a list of sites'],
  ])('names the mistake in %j, and it costs that profile alone', (bad, mistake) => {
    const { profiles, broken, mistakes } = read({ bad, good: { agent: 'one' } });
    expect(mistakes).toEqual([`settings.json: profile bad: ${mistake}`]);
    expect([...profiles.keys()]).toEqual(['good']);
    expect(broken.get('bad')).toEqual([mistake]);
  });

  it('names a switch there is not, with the ones there are', () => {
    expect(read({ bad: { agent: 'one', sandbox: { dokcer: true } } }).mistakes[0]).toMatch(/sandbox has no switch "dokcer" \(it has sandbox, .*docker/);
  });

  it('says when either is no set of names, or a rule names nothing', () => {
    expect(read([], 'quick').mistakes).toEqual(['settings.json: profiles must be a set of names', 'settings.json: rules must be a set of names']);
    const { rules, mistakes } = read({}, { main: 3, worker: 'quick' });
    expect(mistakes).toEqual(['settings.json: the rule for main must be a profile\'s name']);
    expect([...rules.keys()]).toEqual(['worker']);
  });
});
