import { mkdirSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { userDataFolder } from '../command/app-address';
import { codeOf, sourceFiles } from '../testing/source-files';
import { temporaryFolder } from '../testing/temporary-folder';
import { openRecords } from './open-records';
import { recordsFile } from './records-file';

const refuse = (message: string) => { throw new Error(message); };

describe('recordsFile', () => {
  it('is in ~/.dashboard for the installed app, on each system', () => {
    for (const platform of ['linux', 'darwin', 'win32']) {
      const home = temporaryFolder('home-');
      expect(recordsFile(userDataFolder(platform, {}, home), home, platform)).toBe(path.join(home, '.dashboard', 'dashboard.sqlite'));
    }
  });

  it('is in its own userData for any other copy, one moved by XDG_CONFIG_HOME included', () => {
    const home = temporaryFolder('home-');
    const demo = path.join(home, 'demo');
    expect(recordsFile(demo, home, 'linux')).toBe(path.join(demo, 'dashboard.sqlite'));
    const moved = userDataFolder('linux', { XDG_CONFIG_HOME: path.join(home, 'elsewhere') }, home);
    expect(recordsFile(moved, home, 'linux')).toBe(path.join(moved, 'dashboard.sqlite'));
  });

  it('knows the installed app by its folder, however the folder was reached', () => {
    const home = temporaryFolder('home-');
    const installed = userDataFolder('linux', {}, home);
    mkdirSync(installed, { recursive: true });
    symlinkSync(installed, path.join(home, 'link'), 'junction');
    for (const userData of [`${installed}${path.sep}`, path.join(home, 'link')]) {
      expect(recordsFile(userData, home, 'linux')).toBe(path.join(home, '.dashboard', 'dashboard.sqlite'));
    }
  });

  it('lets two copies of the app run at once, each on its own records', () => {
    const home = temporaryFolder('home-');
    const open = (userData: string) => openRecords(recordsFile(userData, home, 'linux'), refuse, ['CREATE TABLE cards (id TEXT) STRICT;']);
    const installed = open(userDataFolder('linux', {}, home));
    const copy = open(path.join(home, 'demo'));
    installed.exec("INSERT INTO cards VALUES ('mine')");
    expect(copy.prepare('SELECT * FROM cards').all()).toEqual([]);
    installed.close();
    copy.close();
  });

  it('is opened by one file in src, which only the app runs, so no command can', () => {
    const opens = sourceFiles('src').filter((file) => /new DatabaseSync\(/.test(codeOf(file)));
    expect(opens).toEqual(['src/main/records/open-records.ts']);
  });
});
