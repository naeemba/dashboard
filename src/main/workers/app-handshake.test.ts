import net from 'node:net';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { APP_RESTART_REQUEST, awaitAcceptance, unacceptedLine, versionRefusal } from './app-handshake';
import { temporaryFolder } from '../testing/temporary-folder';
import { JOB_REQUEST } from '../jobs/job-cli';
import { OPEN_FOLDERS, PROJECT_REQUEST } from '../projects/project-words';
import { neverWithin } from '../../shared/testing/until';

describe('versionRefusal', () => {
  it('answers only the app’s own build', () => {
    expect(versionRefusal('1.4.0+372685450abc', '1.4.0+372685450abc', ['list'])).toBeUndefined();
  });

  // Same release, another commit: still another build, and the two can read a request differently.
  it('refuses another commit of the same release, naming both builds', () => {
    expect(versionRefusal('1.4.0+372685450abc', '1.4.0+aaaaaaaaaaaa', ['run', 'a prompt']))
      .toBe('this command is v1.4.0+aaaaaaaaaaaa and the running Dashboard is v1.4.0+372685450abc — the app needs a restart: ask the person, and on their yes run `dashboard app restart`');
  });

  // The build installed over the running app sends it, to restart onto itself (updates-decision-2).
  it('takes the restart request alone from any build, and nothing riding on it', () => {
    expect(versionRefusal('1.4.0+372685450abc', '2.0.0+aaaaaaaaaaaa', [APP_RESTART_REQUEST])).toBeUndefined();
    expect(versionRefusal('1.4.0+372685450abc', undefined, [APP_RESTART_REQUEST])).toBeUndefined();
    expect(versionRefusal('1.4.0+372685450abc', '2.0.0+aaaaaaaaaaaa', [APP_RESTART_REQUEST, 'now'])).toContain('this command is v2.0.0');
  });

  // A command built before requests carried a stamp sends none, or something that is not one.
  it('calls a command with no stamp an older build', () => {
    expect(versionRefusal('1.4.0+372685450abc', undefined, ['list'])).toContain('this command is an older build');
    expect(versionRefusal('1.4.0+372685450abc', 7, ['list'])).toContain('this command is an older build');
  });

  // A worker's hooks run notify after every rebuild until the restart; a refusal there reaches nobody,
  // and the worker's pane would never say it finished.
  it('lets a hook\'s notify and failed through from any build', () => {
    expect(versionRefusal('1.4.0+372685450abc', '1.4.0+aaaaaaaaaaaa', ['notify', '2:3', 'done'])).toBeUndefined();
    expect(versionRefusal('1.4.0+372685450abc', undefined, ['notify', '2:3', 'done'])).toBeUndefined();
    expect(versionRefusal('1.4.0+372685450abc', '2.0.0', ['failed', '2:3', '--project', '/work/crm', '--error', 'overloaded'])).toBeUndefined();
  });
  // After an install main still lists and releases its panes before the restart.
  it('lets a read and release through from another build of the same major version', () => {
    for (const verb of ['list', 'report', 'status', 'release']) {
      expect(versionRefusal('2.53.0+372685450abc', '2.54.0+aaaaaaaaaaaa', [verb, '2:3'])).toBeUndefined();
    }
    expect(versionRefusal('2.53.0+372685450abc', '3.0.0+aaaaaaaaaaaa', ['list'])).toContain('needs a restart');
    expect(versionRefusal('2.53.0+372685450abc', undefined, ['list'])).toContain('an older build');
    expect(versionRefusal('2.53.0+372685450abc', '2.54.0+aaaaaaaaaaaa', ['run', 'a prompt'])).toContain('needs a restart');
  });

  it('lets job list through from another build of the same major version, and no other job request', () => {
    expect(versionRefusal('2.53.0+372685450abc', '2.54.0+aaaaaaaaaaaa', [JOB_REQUEST, '2:3', '/work/crm', '{"verb":"list"}'])).toBeUndefined();
    expect(versionRefusal('2.53.0+372685450abc', '2.54.0+aaaaaaaaaaaa', [JOB_REQUEST, '2:3', '/work/crm', '{"verb":"list","later":1}'])).toBeUndefined();
    expect(versionRefusal('2.53.0+372685450abc', '2.54.0+aaaaaaaaaaaa', [JOB_REQUEST, '2:3', '/work/crm', 'not json'])).toContain('needs a restart');
    expect(versionRefusal('2.53.0+372685450abc', '2.54.0+aaaaaaaaaaaa', [JOB_REQUEST, '2:3', '/work/crm', '{"verb":"cancel","id":"j1"}'])).toContain('needs a restart');
  });

  // Refused, `project list` would mark nothing open from an install until the restart.
  it('lets project list ask what is open from another build, and no other project request', () => {
    expect(versionRefusal('3.0.0+372685450abc', '3.0.1+aaaaaaaaaaaa', [PROJECT_REQUEST, OPEN_FOLDERS])).toBeUndefined();
    expect(versionRefusal('3.0.0+372685450abc', '3.0.1+aaaaaaaaaaaa', [PROJECT_REQUEST, 'close', '/work/crm', 'crm'])).toContain('needs a restart');
  });
});

describe('unacceptedLine', () => {
  it('says how long it waited and what to do', () => {
    expect(unacceptedLine(5000)).toContain('within 5 seconds');
    expect(unacceptedLine(5000)).toContain('needs a restart');
    expect(unacceptedLine(5000)).toContain('may still act on the request');
  });
});

describe('awaitAcceptance', () => {
  // A connection that fails closes at once; without the close stopping the timer the command would
  // print its failure and then sit out the rest of the timeout before exiting.
  it('stops timing a connection that has closed', async () => {
    const folder = temporaryFolder('handshake-test-');
    const silent = vi.fn();
    const connection = net.connect(path.join(folder, 'none.sock'));
    connection.on('error', () => undefined);
    awaitAcceptance(connection, 50, silent);
    await new Promise((resolve) => connection.once('close', resolve));
    // Past the 50 ms the connection was given, so a timer left running would have fired.
    await neverWithin(100, () => silent.mock.calls.length > 0);
  });
});
