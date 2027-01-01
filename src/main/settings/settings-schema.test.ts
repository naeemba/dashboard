import Ajv from 'ajv';
import { describe, expect, it } from 'vitest';
import { isRecord } from '../../shared/app/is-record';
import { readProxy } from '../../shared/browser/proxy';
import { parseBinding } from '../../shared/keys/binding';
import { defaultSettings, parseSettings, RENAMED_ACTIONS } from '../../shared/settings/settings';
import { RETIRED_AGENT_CAP_FIELD } from '../../shared/settings/agent-caps';
import { ENTRY_FIELDS } from '../agents/profiles/profile-cli';
import { PROFILE_FIELDS, readChoices } from '../agents/profiles/profile';
import { RECIPES } from '../agents/recipes/recipes';
import { SETTINGS_SCHEMA } from './settings-schema';

const accepts = new Ajv({ strict: true, allowUnionTypes: true }).compile(SETTINGS_SCHEMA);

type Lines = Record<string, unknown>;
const at = (value: unknown, path: readonly string[]): unknown => path.reduce<unknown>((each, name) => (each as Lines | undefined)?.[name], value);
const fileWith = (path: readonly string[], value: unknown): Lines => path.reduceRight<unknown>((inner, name) => ({ [name]: inner }), value) as Lines;
const namesIn = (...path: string[]): string[] => Object.keys(at(SETTINGS_SCHEMA, ['properties', ...path.flatMap((name) => [name, 'properties'])]) ?? {});

// Read as the person wrote them, so parseSettings has no line of its own for what is inside.
const BY_HAND = ['profiles', 'rules', 'projects'];

// Taken and dropped, so a file that still has it is not marked wrong.
const RETIRED_SECTIONS = ['review', 'appearance'];

function leaves(value: unknown, path: string[] = []): string[][] {
  if (!isRecord(value) || BY_HAND.includes(path[0])) return [path];
  return Object.entries(value).flatMap(([name, inner]) => leaves(inner, [...path, name]));
}

describe('SETTINGS_SCHEMA', () => {
  // A new setting is added to Settings and defaultSettings; this is what asks for its line here.
  it('has a line for every setting, and none for what is no setting', () => {
    const settings = defaultSettings(false);
    expect(namesIn().sort()).toEqual(['$schema', ...RETIRED_SECTIONS, ...Object.keys(settings)].sort());
    const retired: Record<string, string[]> = { keys: Object.values(RENAMED_ACTIONS), agents: [RETIRED_AGENT_CAP_FIELD] };
    for (const [section, value] of Object.entries(settings)) {
      if (!isRecord(value) || BY_HAND.includes(section) || section === 'theme') continue;
      expect(namesIn(section).sort(), section).toEqual([...Object.keys(value), ...(retired[section] ?? [])].sort());
    }
  });

  it('takes the settings the app ships with on either platform, a file with none, one with a retired section, and a $schema line', () => {
    for (const file of [defaultSettings(true), defaultSettings(false), {}, { review: { autoLoop: false, autoMerge: true } }, { appearance: { v3: false } }, { appearance: { v3: true } }, { $schema: './settings.schema.json' }]) {
      expect(accepts(file), JSON.stringify(accepts.errors)).toBe(true);
    }
  });

  // The schema is a second telling of what parseSettings takes, so every setting is asked both ways.
  const values = [true, false, null, -1, 0, 0.1, 0.5, 1, 1.5, 2, 5.5, 6, 72, 73, 100, 101, 1440, 1441, 65_535, 65_536, '', ' ', 'none', 'cap', 'high', 'opus', [], {}];
  it.each(leaves(defaultSettings(false)).filter(([section, name]) => ![...BY_HAND, 'theme', 'keys'].includes(section) && name !== 'proxy'))('takes for %s %s what the app takes', (...path) => {
    for (const value of values) {
      const read = at(parseSettings(fileWith(path, value), false), path);
      // "none" is how these are cleared by hand.
      const isCleared = value === 'none' && read === null && path[0] === 'workers';
      const isBlankOwn = value === ' ' && read === '';
      expect(accepts(fileWith(path, value)), `${path.join('.')}: ${JSON.stringify(value)}`).toBe(read === value || isCleared || isBlankOwn);
    }
  });

  it('takes a theme by its name or a map of its colours', () => {
    for (const theme of ['near-black', {}, { background: '#0F1011' }]) expect(accepts({ theme }), JSON.stringify(theme)).toBe(true);
    for (const theme of ['dark', null, { background: '#fff' }, { backgruond: '#000000' }]) expect(accepts({ theme }), JSON.stringify(theme)).toBe(false);
  });

  it('takes the keys the app can read, however they are written', () => {
    for (const key of ['Ctrl+Shift+K', 'shift+ctrl+f12', 'Cmd + [', 'alt+backspace', ']', 'Ctrl+-', 'Ctrl+.', 'Super+K', 'Ctrl+', 'Ctrl+F13', 'Ctrl+Slash', 'Ctrl+KK', '']) {
      expect(accepts({ keys: { help: key } }), key).toBe(parseBinding(key) !== null);
    }
    expect(accepts({ keys: { help: null } })).toBe(true);
    expect(accepts({ keys: { hlep: 'Ctrl+K' } })).toBe(false);
  });

  it('takes the proxies the app takes', () => {
    const server = 'socks5://127.0.0.1:1080';
    for (const proxy of [{ server, hosts: ['*.example.com'] }, { server: 'https://proxy.example', hosts: ['a.b'] }, { server: 'sock5://127.0.0.1:1080', hosts: ['a.b'] }, { server, hosts: [] }, { server }, { hosts: ['a.b'] }, 'none']) {
      expect(accepts({ browser: { proxy } }), JSON.stringify(proxy)).toBe(!('refused' in readProxy(proxy)));
    }
  });

  const profile = { agent: RECIPES[0].id };
  const profiles: unknown[] = [
    profile, { ...profile, model: 'opus', effort: 'low', level: 'ask', second: 'careful' }, { ...profile, model: null, level: null, sandbox: null },
    {}, 'claude', { agent: null }, { ...profile, agnet: 'x' }, { ...profile, model: '' }, { ...profile, effort: 3 }, { ...profile, level: 'yolo' }, { ...profile, sandbox: 'off' },
    ...[{ docker: true }, { docker: 'yes' }, { dokcer: true }, { internet: 'open' }, { internet: 'closed' }, { internet: true }].map((sandbox) => ({ ...profile, sandbox })),
    ...['example.com', '*.example.com', 'example.com:443', 'localhost:3000', '[::1]:80', '*', '*.com', 'https://example.com', 'example.com/x', 'example.com:0', ''].map((site) => ({ ...profile, sandbox: { internet: [site] } })),
  ];
  it.each(profiles)('takes the profile %j where the app finds no mistake in it, in a project too', (each) => {
    const isRight = readChoices('settings.json', { profiles: { quick: each }, rules: {} }).mistakes.length === 0;
    expect(accepts({ profiles: { quick: each } })).toBe(isRight);
    expect(accepts({ projects: { '~/crm': { profiles: { quick: each } } } })).toBe(isRight);
  });

  it('has every field of a profile and of a project', () => {
    const fields = ['properties', 'profiles', 'additionalProperties', 'properties'];
    expect(Object.keys(at(SETTINGS_SCHEMA, fields) as Lines)).toEqual(PROFILE_FIELDS);
    expect(Object.keys(at(SETTINGS_SCHEMA, ['properties', 'projects', 'additionalProperties', 'properties']) as Lines)).toEqual(ENTRY_FIELDS);
  });

  it('marks an agent the app does not know, which is told only when a start needs it', () => {
    expect(accepts({ profiles: { quick: { agent: 'opncode' } } })).toBe(false);
  });

  it('takes a rule that names a profile, and a project by its whole path', () => {
    expect(accepts({ rules: { worker: 'quick', default: 'careful' }, projects: { '/crm': { rules: { main: 'quick' } } } })).toBe(true);
    for (const wrong of [{ rules: { worker: '' } }, { rules: { worker: { agent: 'claude' } } }, { projects: { crm: {} } }, { projects: { '~/crm': { agent: 'claude' } } }]) {
      expect(accepts(wrong), JSON.stringify(wrong)).toBe(false);
    }
  });
});
