import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../shared/settings/settings';
import { temporaryFolder } from '../testing/temporary-folder';
import { settingsAtLaunch } from './settings-at-launch';
import { SETTINGS_SCHEMA_FILE } from './settings-schema';

const stop = (title: string, detail: string): never => { throw new Error(`${title}: ${detail}`); };
const settingsFile = (text?: string): string => {
  const file = path.join(temporaryFolder('settings-at-launch-'), 'dashboard', 'settings.json');
  mkdirSync(path.dirname(file));
  if (text !== undefined) writeFileSync(file, text);
  return file;
};

describe('settingsAtLaunch', () => {
  it.each([
    ['{\n  "font": { "size": 14 },,\n  "rules": {}\n}\n', 'does not read, line 2: one comma too many'],
    ['', 'does not read, line 1: the file is empty'],
    ['[]', 'does not hold an object'],
    ['null', 'does not hold an object'],
  ])('stops on %j, naming the file and the mistake, and leaves its bytes', (text, mistake) => {
    const file = settingsFile(text);
    expect(() => settingsAtLaunch(file, false, stop)).toThrow(`Dashboard cannot read its settings: ${file} ${mistake}`);
    expect(readFileSync(file, 'utf8')).toBe(text);
  });

  it('stops on one that is there and cannot be read at all', () => {
    const file = settingsFile();
    mkdirSync(file);
    expect(() => settingsAtLaunch(file, false, stop)).toThrow('Dashboard cannot read its settings');
  });

  it('goes on with no file, and with one that reads but holds a wrong value', () => {
    expect(settingsAtLaunch(settingsFile(), false, stop)).toEqual(defaultSettings(false));
    const profiles = { quick: { agent: 'nobody' } };
    expect(settingsAtLaunch(settingsFile(JSON.stringify({ font: { size: 'big' }, profiles })), false, stop)).toEqual({ ...defaultSettings(false), profiles });
  });

  it('puts this build\'s schema beside the file, for a launch that stops too', () => {
    const file = settingsFile('{');
    expect(() => settingsAtLaunch(file, false, stop)).toThrow();
    const schema = path.join(path.dirname(file), SETTINGS_SCHEMA_FILE);
    expect(JSON.parse(readFileSync(schema, 'utf8'))).toMatchObject({ type: 'object' });
  });

  it('goes on when the schema cannot be written', () => {
    const file = settingsFile('{ "weatherPlace": "Oslo" }');
    mkdirSync(path.join(path.dirname(file), SETTINGS_SCHEMA_FILE));
    expect(settingsAtLaunch(file, false, stop).weatherPlace).toBe('Oslo');
  });
});
