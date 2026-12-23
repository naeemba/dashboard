import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { assetFor, installFolder, isNewer, isPreRelease, newestRelease, readRelease, releaseFolderUrl, releasesUrl, stagingFolder, updateRefusal } from './release';

const DOWNLOAD = 'https://github.com/naeemba/dashboard/releases/download/v2.45.0';
const ANSWER = {
  tag_name: 'v2.45.0',
  html_url: 'https://github.com/naeemba/dashboard/releases/tag/v2.45.0',
  body: "## Downloads\n\n- macOS: [zip](x)\n\n## What's new\n\n- One update action\n- Fix the board\n\n## Other\n\n- not a note\n",
  assets: [
    { name: 'Dashboard-linux-x64-2.45.0.zip', size: 10, browser_download_url: `${DOWNLOAD}/Dashboard-linux-x64-2.45.0.zip` },
    { name: 'RELEASES', size: 81, browser_download_url: `${DOWNLOAD}/RELEASES` },
    { name: 'broken' },
  ],
};

describe('readRelease', () => {
  it('reads the version, the What\'s new lines and the assets', () => {
    expect(readRelease(ANSWER)).toEqual({
      version: '2.45.0',
      notes: ['One update action', 'Fix the board'],
      url: ANSWER.html_url,
      assets: [
        { name: 'Dashboard-linux-x64-2.45.0.zip', size: 10, url: `${DOWNLOAD}/Dashboard-linux-x64-2.45.0.zip` },
        { name: 'RELEASES', size: 81, url: `${DOWNLOAD}/RELEASES` },
      ],
    });
  });

  it('refuses an answer that is not a release', () => {
    expect(readRelease({ message: 'API rate limit exceeded' })).toBeNull();
    expect(readRelease({ ...ANSWER, tag_name: 'nightly' })).toBeNull();
  });
});

describe('isNewer', () => {
  it('compares the semver and ignores the commit stamp', () => {
    expect(isNewer('2.45.0', '2.44.0+acf504ceef1b')).toBe(true);
    expect(isNewer('2.44.0', '2.44.0+0123456789ab')).toBe(false);
    expect(isNewer('2.44.0', '2.45.0+0123456789ab')).toBe(false);
    expect(isNewer('2.10.0', '2.9.9+unknown')).toBe(true);
    expect(isNewer('3.0.0', 'garbage')).toBe(false);
  });

  it('orders the pre-releases of a version before it, by number and not by letter', () => {
    const inOrder = ['2.86.1', '3.0.0-alpha.2', '3.0.0-alpha.10', '3.0.0-beta.1', '3.0.0', '3.0.1'];
    for (const [index, version] of inOrder.entries()) {
      for (const [other, running] of inOrder.entries()) {
        expect(isNewer(version, `${running}+0123456789ab`), `${version} over ${running}`).toBe(index > other);
      }
    }
  });
});

describe('newestRelease', () => {
  const tagged = (tag: string) => ({ ...ANSWER, tag_name: tag });

  it('takes the newest of either kind from a list, whatever order GitHub lists it in', () => {
    const list = [tagged('v2.86.1'), tagged('v3.0.0-alpha.10'), { broken: true }, tagged('v3.0.0-alpha.2')];
    expect(newestRelease(list)?.version).toBe('3.0.0-alpha.10');
    expect(newestRelease([...list, tagged('v3.0.0')])?.version).toBe('3.0.0');
  });

  it('reads GitHub\'s one latest release, and nothing from an answer with none', () => {
    expect(newestRelease(ANSWER)?.version).toBe('2.45.0');
    expect(newestRelease([])).toBeNull();
    expect(newestRelease({ message: 'API rate limit exceeded' })).toBeNull();
  });

  it('asks for the latest release alone unless pre-releases are on', () => {
    expect(releasesUrl(false)).toBe('https://api.github.com/repos/naeemba/dashboard/releases/latest');
    expect(releasesUrl(true)).toBe('https://api.github.com/repos/naeemba/dashboard/releases?per_page=30');
  });
});

describe('isPreRelease', () => {
  it('is an alpha or a beta, never a stable build or one that does not read', () => {
    expect(isPreRelease('3.0.0-alpha.1+0123456789ab')).toBe(true);
    expect(isPreRelease('3.0.0+0123456789ab')).toBe(false);
    expect(isPreRelease('unknown')).toBe(false);
  });
});

describe('assetFor', () => {
  const release = readRelease(ANSWER)!;

  it('picks the zip on Linux and RELEASES on Windows', () => {
    expect(assetFor(release, 'linux', 'x64')).toMatchObject({ name: 'Dashboard-linux-x64-2.45.0.zip', size: 10 });
    const windows = assetFor(release, 'win32', 'x64');
    expect('url' in windows && releaseFolderUrl(windows)).toBe(DOWNLOAD);
  });

  it('refuses a machine the release has no download for', () => {
    expect(assetFor(release, 'linux', 'arm64')).toEqual({ refused: 'v2.45.0 has no download for linux arm64; install it by hand' });
    expect(assetFor(release, 'darwin', 'arm64')).toEqual({ refused: 'v2.45.0 has no Dashboard-darwin-arm64-2.45.0.zip to download' });
  });
});

describe('installFolder', () => {
  it('is the executable\'s folder on Linux and the bundle on a mac', () => {
    expect(installFolder('linux', '/home/me/.local/opt/dashboard/Dashboard', true, () => false)).toBe('/home/me/.local/opt/dashboard');
    expect(installFolder('darwin', '/Applications/Dashboard.app/Contents/MacOS/Dashboard', true, () => false)).toBe('/Applications/Dashboard.app');
    // The platform's own separator: Windows joins with a backslash.
    expect(stagingFolder('/home/me/.local/opt/dashboard')).toBe(path.join('/home/me/.local/opt', '.dashboard.update'));
  });

  it('refuses a development run', () => {
    expect(installFolder('linux', '/repo/node_modules/electron/dist/electron', false, () => false)).toHaveProperty('refused');
  });

  it('is a Squirrel install on Windows only with Update.exe above it, and refuses a rebuild.sh install', () => {
    const squirrel = (file: string) => file === 'C:\\Users\\me\\AppData\\Local\\Dashboard\\Update.exe';
    expect(installFolder('win32', 'C:\\Users\\me\\AppData\\Local\\Dashboard\\app-2.50.0\\Dashboard.exe', true, squirrel))
      .toBe('C:\\Users\\me\\AppData\\Local\\Dashboard\\app-2.50.0');
    expect(installFolder('win32', 'C:\\Users\\me\\AppData\\Local\\Programs\\Dashboard\\Dashboard.exe', true, squirrel))
      .toEqual({ refused: 'this build came from scripts/rebuild.sh; it updates by rebuilding' });
  });
});

describe('updateRefusal', () => {
  const release = readRelease(ANSWER)!;

  it('refuses a development run before a missing download, and lets an install with its download through', () => {
    const development = { refused: 'this is a development run' };
    expect(updateRefusal(development, release, 'linux', 'arm64')).toBe(development);
    expect(updateRefusal('/opt/dashboard', release, 'linux', 'arm64')).toEqual({ refused: 'v2.45.0 has no download for linux arm64; install it by hand' });
    expect(updateRefusal('/opt/dashboard', release, 'linux', 'x64')).toBeNull();
  });
});
