import { describe, expect, it } from 'vitest';
import { MANAGER_PROJECT } from '../../shared/manager/manager';
import { askerName, crossProjectRefusal } from './cross-project';

describe('crossProjectRefusal', () => {
  it('refuses only a project\'s main starting work in another project', () => {
    expect(crossProjectRefusal({ pane: '1:0', paneProject: '/work/accounting' }, '/work/ledgeria')).toContain('main-accounting');
    expect(crossProjectRefusal({ pane: '1:0', paneProject: '/work/accounting' }, '/work/accounting/')).toBeNull();
    expect(crossProjectRefusal({ pane: '1:2', paneProject: '/work/accounting' }, '/work/ledgeria')).toBeNull();
    expect(crossProjectRefusal({}, '/work/ledgeria')).toBeNull();
    expect(crossProjectRefusal({ pane: '0:0', paneProject: MANAGER_PROJECT.path }, '/work/ledgeria')).toBeNull();
  });
});

describe('askerName', () => {
  it('names the main or worker a request came from, or a terminal outside the app', () => {
    expect(askerName({ pane: '1:0', paneProject: '/work/api' })).toBe('main-api');
    expect(askerName({ pane: '1:2', paneProject: '/work/api' })).toBe('api-terminal-3');
    expect(askerName({})).toBe('a command typed outside the app');
  });
});
