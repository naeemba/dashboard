import { describe, expect, it, vi } from 'vitest';
import { off, PROJECT_WITH_ALL } from '../../shared/testing/features-off';
import { shownView } from '../../shared/features/features';
import { sectionStep } from '../../shared/manager/manager-sections';
import { defaultSettings } from '../../shared/settings/settings';
import { actionByName } from '../../shared/keys/actions';
import { key, keyScreen } from '../../shared/keys/test-key';
import { rowsOf, settingsSections } from '../settings/settings-sections';
import { BLURBS, helpSections } from './help';
import { mapShortcut } from './shortcuts';
import { whichKeyRows } from './which-key';

vi.mock('../../shared/features/is-feature-on', () => import('../../shared/testing/features-off'));

const settings = defaultSettings(false);
const { keys } = settings;
const openBrowser = key({ code: 'KeyB', ctrlKey: true, shiftKey: true });

// Each door asked with a feature off: it reads the list.
describe('a feature turned off', () => {
  it('has its keys unheard, for that project alone', () => {
    const on = { kind: 'mode-set', mode: 'browser' };
    expect(mapShortcut(openBrowser, keyScreen(keys, { project: '/work/api' }))).toEqual(on);
    off.add('browser');
    expect(mapShortcut(openBrowser, keyScreen(keys, { project: '/work/api' }))).toBeNull();
    expect(mapShortcut(openBrowser, keyScreen(keys, { project: PROJECT_WITH_ALL }))).toEqual(on);
  });

  it('hides no terminals key sharing a binding with one of its Claude keys', () => {
    const shared = { ...keys, 'claude-usage': 'alt+q', 'terminal-name': 'alt+q' };
    const pressed = () => mapShortcut(key({ code: 'KeyQ', altKey: true }), keyScreen(shared, { mode: 'terminals', chatFocused: true, project: '/work/api' }));
    expect(pressed()).toEqual(actionByName('claude-usage')?.action);
    off.add('usage');
    expect(pressed()).toEqual(actionByName('terminal-name')?.action);
  });

  it('has its keys out of the help and the which-key strip', () => {
    const held = { ctrl: true, shift: true, alt: false, meta: false };
    const listed = (project: string) => [
      ...helpSections(keyScreen(keys, { project }), false).flatMap((section) => section.shortcuts),
      ...whichKeyRows(held, keyScreen(keys, { project }), false),
    ].filter((row) => /browser/i.test(row.action) && !row.action.startsWith('Follow')).length;
    expect(listed('/work/api')).toBe(2);
    off.add('browser');
    expect(listed('/work/api')).toBe(0);
    expect(listed(PROJECT_WITH_ALL)).toBe(2);
  });

  it('is named in no blurb of another screen, which are not split by feature', () => {
    for (const [name, blurb] of Object.entries(BLURBS)) if (name !== 'browser') expect(blurb, name).not.toMatch(/browser/i);
  });

  it('keeps the row that turns it on again, and only that', () => {
    off.add('browser');
    const rows = rowsOf(settingsSections(settings, 'linux')).filter((row) => /browser/i.test(row.label) && !row.label.startsWith('Follow'));
    expect(rows.map((row) => row.kind === 'toggle' && row.name)).toEqual(['browser']);
  });

  it('has its rows out of the settings screen, and a group left empty with them', () => {
    const groups = () => settingsSections(settings, 'linux').flatMap((section) => section.groups).map((group) => group.title);
    expect(groups()).toEqual(expect.arrayContaining(['Browser', 'Budget', 'Agents']));
    off.add('browser').add('usage');
    expect(groups()).not.toContain('Browser');
    expect(groups()).not.toContain('Budget');
    expect(rowsOf(settingsSections(settings, 'linux')).some((row) => row.kind === 'key' && row.name === 'mode-browser')).toBe(false);
    // One with a note and no rows of its own stays.
    expect(settingsSections(settings, 'darwin').flatMap((section) => section.groups).map((group) => group.title)).toContain('Agents');
  });

  it('gives its view up to the terminals', () => {
    expect(shownView('browser', '/work/api')).toBe('browser');
    off.add('browser');
    expect(shownView('browser', '/work/api')).toBe('terminals');
  });

  it('is stepped over along the manager\'s tabs', () => {
    expect(sectionStep('terminals', 0, 1, 'next')).toEqual({ mode: 'browser', pageIndex: 0 });
    off.add('browser');
    expect(sectionStep('terminals', 0, 1, 'next')).toEqual({ mode: 'pages', pageIndex: 0 });
  });
});
