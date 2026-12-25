import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_ON } from '../../shared/features/feature-switches';
import { featureSwitches, isFeatureOn, setFeatureSwitches } from '../../shared/features/is-feature-on';
import { temporaryFolder } from '../testing/temporary-folder';
import { appFeatureSwitches, FEATURES_VARIABLE, featuresFor, loadFeatureSwitches } from './switches';

// Both files under a home of the test's own: os.homedir() is where the reader looks.
let home = '';
vi.mock('node:os', async (original) => ({ ...await original<typeof import('node:os')>(), homedir: () => home }));

const projectsFile = () => path.join(home, '.dashboard', 'projects.yaml');
const entry = (browser: string) => `- name: api\n  path: /work/api\n  features:\n    browser: ${browser}\n`;

beforeEach(() => {
  home = temporaryFolder('feature-switches-');
  vi.stubEnv('XDG_CONFIG_HOME', path.join(home, '.config'));
  mkdirSync(path.join(home, '.dashboard'));
  mkdirSync(path.join(home, '.config', 'dashboard'), { recursive: true });
});
afterEach(() => {
  vi.unstubAllEnvs();
  setFeatureSwitches(ALL_ON);
});

describe('loadFeatureSwitches', () => {
  it('reads the person\'s setting and the project\'s own, as a command starts', () => {
    loadFeatureSwitches('/work/api');
    expect(isFeatureOn('browser', '/work/api')).toBe(true);
    writeFileSync(path.join(home, '.config', 'dashboard', 'settings.json'), '{"features":{"browser":false}}');
    loadFeatureSwitches(null);
    expect(isFeatureOn('browser', '/work/api')).toBe(false);
    writeFileSync(projectsFile(), entry('true'));
    loadFeatureSwitches('/work/api');
    expect(isFeatureOn('browser', '/work/api')).toBe(true);
    expect(isFeatureOn('browser', '/work/web')).toBe(false);
  });

  it('takes what the app handed over, where the sandbox hides both files', () => {
    writeFileSync(projectsFile(), entry('false'));
    loadFeatureSwitches('/work/api');
    vi.stubEnv(FEATURES_VARIABLE, featuresFor('/work/api'));
    writeFileSync(projectsFile(), entry('true'));
    loadFeatureSwitches('/work/api');
    expect(isFeatureOn('browser', '/work/api')).toBe(false);
    // Words of another version, which may name other features.
    vi.stubEnv(FEATURES_VARIABLE, '{"board":"off"}');
    loadFeatureSwitches('/work/api');
    expect(isFeatureOn('browser', '/work/api')).toBe(true);
  });

  it('falls back on the person\'s setting when projects.yaml does not read', () => {
    writeFileSync(projectsFile(), entry('maybe'));
    loadFeatureSwitches('/work/api');
    expect(isFeatureOn('browser', '/work/api')).toBe(true);
  });
});

describe('appFeatureSwitches', () => {
  function app() {
    const person = { ...ALL_ON.person };
    const changed = vi.fn();
    const reread = vi.fn();
    return { person, changed, reread, refresh: appFeatureSwitches({ person: () => ({ ...person }), openProjects: () => [], changed, reread }) };
  }

  // First: a watch is never taken down, as the app has one, and an earlier test's would hear this too.
  it('takes a change to projects.yaml while it runs, and has the window told', async () => {
    const { reread, changed } = app();
    writeFileSync(projectsFile(), entry('false'));
    await vi.waitFor(() => expect(reread).toHaveBeenCalledOnce(), { timeout: 5000 });
    expect(changed).toHaveBeenCalledOnce();
    expect(isFeatureOn('browser', '/work/api')).toBe(false);
  });

  it('says once that a switch moved, after every door has it', () => {
    const { person, changed, reread, refresh } = app();
    refresh();
    expect(changed).not.toHaveBeenCalled();
    person.browser = false;
    changed.mockImplementation(() => expect(isFeatureOn('browser', '/work/api')).toBe(false));
    refresh();
    refresh();
    expect(changed).toHaveBeenCalledOnce();
    expect(reread).not.toHaveBeenCalled();
  });

  it('keeps what a project last said while its file does not read, and drops it with the file', () => {
    writeFileSync(projectsFile(), entry('false'));
    const { refresh, reread } = app();
    expect(featureSwitches().projects).toEqual({ '/work/api': { browser: false } });
    writeFileSync(projectsFile(), entry('maybe'));
    refresh();
    expect(reread).not.toHaveBeenCalled();
    expect(isFeatureOn('browser', '/work/api')).toBe(false);
    rmSync(projectsFile());
    // A refresh no watch asked for has the window told too.
    refresh();
    expect(reread).toHaveBeenCalledOnce();
    expect(isFeatureOn('browser', '/work/api')).toBe(true);
  });
});
