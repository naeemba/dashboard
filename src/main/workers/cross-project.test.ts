import { mkdirSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { MAIN_INDEX, terminalId } from '../../shared/panes/terminals';
import { MANAGER_FOLDER } from '../manager/manager-terminals';
import { temporaryFolder } from '../testing/temporary-folder';
import { askerAddress, askerName, crossProjectRefusal, projectAsked } from './cross-project';

describe('crossProjectRefusal', () => {
  it('refuses only a project\'s main starting work in another project', () => {
    expect(crossProjectRefusal({ pane: '1:0', paneProject: '/work/accounting' }, '/work/ledgeria')).toContain('message send <that name>');
    expect(crossProjectRefusal({ pane: '1:0', paneProject: '/work/accounting' }, '/work/accounting/')).toBeNull();
    expect(crossProjectRefusal({ pane: '1:2', paneProject: '/work/accounting' }, '/work/ledgeria')).toBeNull();
    expect(crossProjectRefusal({}, '/work/ledgeria')).toBeNull();
  });

  it('lets the manager\'s main dispatch into any project, as its pane asks', () => {
    expect(crossProjectRefusal({ pane: terminalId(MANAGER_SLOT, MAIN_INDEX), paneProject: MANAGER_FOLDER }, '/work/crm')).toBeNull();
  });

  it('takes a project reached through a symlink for the same project', () => {
    const root = temporaryFolder('cross-project-');
    const real = path.join(root, 'api');
    const link = path.join(root, 'link');
    mkdirSync(real);
    symlinkSync(real, link, 'junction');
    expect(crossProjectRefusal({ pane: '1:0', paneProject: link }, real)).toBeNull();
  });
});

describe('projectAsked', () => {
  const findProject = (word: string) => (word === 'crm' ? { ok: true as const, name: 'crm', path: '/work/crm' } : { ok: false as const, message: `no project is called ${word}` });

  it('answers the named project, or why it is refused', () => {
    expect(projectAsked({ pane: '1:0', paneProject: '/work/api' }, null, findProject)).toEqual({ path: null });
    expect(projectAsked({ pane: '1:2', paneProject: '/work/api' }, 'crm', findProject)).toEqual({ path: '/work/crm' });
    expect(projectAsked({}, 'nope', findProject)).toEqual({ refused: 'no project is called nope' });
    expect(projectAsked({ pane: '1:0', paneProject: '/work/api' }, 'crm', findProject)).toHaveProperty('refused', expect.stringContaining('main-crm'));
  });
});

describe('askerAddress', () => {
  it('is the session a request came from, and none for a terminal outside the app', () => {
    expect(askerAddress({ pane: '1:0', paneProject: '/work/api' })).toEqual({ project: '/work/api', place: 0 });
    expect(askerAddress({ pane: '1:2', paneProject: '/work/api' })).toEqual({ project: '/work/api', place: 2 });
    expect(askerAddress({ pane: '1:2' })).toBeNull();
  });
});

describe('askerName', () => {
  it('names the main or worker a request came from, or a terminal outside the app', () => {
    expect(askerName({ pane: '1:0', paneProject: '/work/api' })).toBe('main-api');
    expect(askerName({ pane: '1:2', paneProject: '/work/api' })).toBe('api-terminal-3');
    expect(askerName({})).toBe('a command typed outside the app');
  });
});
