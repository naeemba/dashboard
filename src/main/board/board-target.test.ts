import { describe, expect, it } from 'vitest';
import { homeDirectoryRefusal } from './board-cli';
import { boardTarget, type BoardTargetPorts } from './board-target';

const ports: BoardTargetPorts = {
  isHome: (directory) => directory === '/home/ann',
  projectRoot: (directory) => (directory.startsWith('/work/api') ? '/work/api' : null),
  named: (word) => (word === 'crm' ? { ok: true, name: 'new-crm', path: '/work/crm' } : { ok: false, message: `no project is called ${word}` }),
};

describe('boardTarget', () => {
  it('is the project the folder is in, words untouched', () => {
    expect(boardTarget(['move', 'abc', 'Done'], '/work/api/src', ports)).toEqual({ ok: true, project: '/work/api', named: false, commandArguments: ['move', 'abc', 'Done'] });
  });

  // Run from a plain terminal in ~/Downloads, a board seeded there is a card nobody sees.
  it('refuses a folder in no project, and the home directory with its own line', () => {
    expect(boardTarget(['list'], '/tmp/x', ports)).toMatchObject({ ok: false, message: expect.stringContaining('--project') });
    expect(boardTarget(['list'], '/home/ann', ports)).toEqual({ ok: false, message: homeDirectoryRefusal() });
  });

  // Main ran `cd /tmp && …` in its pane and the command could not find its project.
  it('takes the project of the pane the command runs in for a folder in no project', () => {
    expect(boardTarget(['list'], '/tmp', { ...ports, paneProject: '/work/api' })).toEqual({ ok: true, project: '/work/api', named: false, commandArguments: ['list'] });
    expect(boardTarget(['list'], '/work/api/src', { ...ports, paneProject: '/work/crm' })).toMatchObject({ project: '/work/api' });
    expect(boardTarget(['list'], '/tmp', { ...ports, paneProject: '/home/ann' })).toMatchObject({ ok: false });
  });

  it('takes --project anywhere in the words, from any folder, and hands the rest on', () => {
    expect(boardTarget(['list', '--project', 'crm'], '/home/ann', ports)).toEqual({ ok: true, project: '/work/crm', named: true, commandArguments: ['list'] });
    expect(boardTarget(['--project', 'crm', 'set', 'abc', '--priority', 'high'], '/tmp', ports))
      .toEqual({ ok: true, project: '/work/crm', named: true, commandArguments: ['set', 'abc', '--priority', 'high'] });
    expect(boardTarget(['list', '--project=crm', '--all'], '/tmp', ports)).toEqual({ ok: true, project: '/work/crm', named: true, commandArguments: ['list', '--all'] });
  });

  it('refuses --project with no word, or a word that is not a project', () => {
    expect(boardTarget(['list', '--project'], '/work/api', ports)).toMatchObject({ ok: false });
    expect(boardTarget(['list', '--project='], '/work/api', ports)).toMatchObject({ ok: false });
    expect(boardTarget(['--project', '--notes', 'x'], '/work/api', ports)).toMatchObject({ ok: false });
    expect(boardTarget(['list', '--project', 'cr'], '/work/api', ports)).toEqual({ ok: false, message: 'no project is called cr' });
  });
});
