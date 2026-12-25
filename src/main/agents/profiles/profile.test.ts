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
      .toEqual({ name: 'plain', agent: 'one', model: null, effort: null, level: 'go-ahead', levelLeftOut: true, sandbox: {}, second: null });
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
    [{ agent: 'one', sandbox: { internet: ['a.com', ' '] } }, 'sandbox internet must be "open" or a list of sites'],
    ...['https://example.com', 'example.com/docs', '*', '*.com', 'example.com:https', 'example.com:65536'].map((site): [unknown, string] =>
      [{ agent: 'one', sandbox: { internet: [site] } }, `sandbox internet takes no site "${site}" (one is example.com, *.example.com or example.com:443)`]),
  ])('names the mistake in %j, and it costs that profile alone', (bad, mistake) => {
    const { profiles, broken, mistakes } = read({ bad, good: { agent: 'one' } });
    expect(mistakes).toEqual([`settings.json: profile bad: ${mistake}`]);
    expect([...profiles.keys()]).toEqual(['good']);
    expect(broken.get('bad')).toEqual([mistake]);
  });

  it('keeps each site without the spaces round it', () => {
    const internet = [' example.com ', '*.example.com', 'example.com:65535', 'localhost:3000', '127.0.0.1:80', '[::1]:443'];
    const { profiles, mistakes } = read({ quick: { agent: 'one', sandbox: { internet } } });
    expect(mistakes).toEqual([]);
    expect(profiles.get('quick')?.sandbox.internet).toEqual(internet.map((site) => site.trim()));
  });

  it('names a switch there is not, with the ones there are', () => {
    expect(read({ bad: { agent: 'one', sandbox: { dokcer: true } } }).mistakes[0]).toMatch(/sandbox has no switch "dokcer" \(it has sandbox, .*docker/);
  });

  it('says when either is no set of names, or a rule names nothing', () => {
    const both = ['settings.json: profiles must be a set of names', 'settings.json: rules must be a set of names'];
    expect(read([], 'quick')).toMatchObject({ mistakes: both, unread: both });
    const { rules, mistakes, unread } = read({}, { main: 3, worker: 'quick' });
    expect(mistakes).toEqual(['settings.json: the rule for main must be a profile\'s name']);
    expect(unread).toEqual([]);
    expect([...rules]).toEqual([['main', null], ['worker', 'quick']]);
  });
});
