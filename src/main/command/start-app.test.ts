import { describe, expect, it } from 'vitest';
import { appEnvironment, appLaunchArguments, appStarter, appStartRefusal } from './start-app';

describe('appStartRefusal', () => {
  it('refuses an unset DASHBOARD_APP and one naming a file that is gone', () => {
    expect(appStartRefusal(undefined, () => true)).toContain('DASHBOARD_APP is not set');
    expect(appStartRefusal('/opt/dashboard/dashboard', () => false)).toBe('/opt/dashboard/dashboard does not exist — rebuild and reinstall the app with rebuild.sh');
    expect(appStartRefusal('/opt/dashboard/dashboard', () => true)).toBeNull();
    expect(appStarter({ DASHBOARD_APP: '/gone' }, () => false)).toBeNull();
  });
});

describe('appEnvironment', () => {
  it('drops the calling Claude session and the pane variables, keeps the rest', () => {
    expect(appEnvironment({
      HOME: '/home/ann', PATH: '/bin', CLAUDECODE: '1', CLAUDE_PID: '9', CLAUDE_CODE_SESSION_ID: 'x',
      CLAUDE_CODE_MESSAGING_TOKEN: 't', DASHBOARD_SOCKET: '/run/s', DASHBOARD_APP: '/opt/d', CLAUDE_CONFIG_DIR: '/c',
    })).toEqual({ HOME: '/home/ann', PATH: '/bin', CLAUDE_CONFIG_DIR: '/c' });
  });

  it('drops the calling OpenCode session, and keeps what the person set for it', () => {
    const own = { AGENT: 'mine', OPENCODE_CONFIG_DIR: '/c' };
    const ofFlags = { OPENCODE_CONSOLE_TOKEN: 't', OPENCODE_PURE: '1', OPENCODE_PRINT_LOGS: '1', OPENCODE_LOG_LEVEL: 'DEBUG' };
    expect(appEnvironment(own)).toEqual(own);
    expect(appEnvironment({ ...own, OPENCODE: '1', OPENCODE_PID: '9', OPENCODE_CLIENT: 'acp', OPENCODE_PERMISSION: '{}', OPENCODE_CONFIG_CONTENT: '{}', ...ofFlags })).toEqual({ OPENCODE_CONFIG_DIR: '/c' });
  });

  it('keeps the person\'s own provider when no session is around it', () => {
    expect(appEnvironment({ CLAUDE_CODE_USE_BEDROCK: '1', DASHBOARD_APP: '/opt/d' })).toEqual({ CLAUDE_CODE_USE_BEDROCK: '1' });
  });

  it('keeps a sign-in the person set in a variable, not one handed to a single session', () => {
    const signIn = { CLAUDE_CODE_OAUTH_TOKEN: 't', CLAUDE_CODE_USE_BEDROCK: '1' };
    expect(appEnvironment({ ...signIn, CLAUDECODE: '1', CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR: '3' })).toEqual(signIn);
  });
});

describe('appLaunchArguments', () => {
  it('opens the app on the pane\'s userData folder when the pane names one', () => {
    expect(appLaunchArguments({ DASHBOARD_USER_DATA: '/tmp/copy' }, ['--project', 'x'])).toEqual(['--user-data-dir=/tmp/copy', '--project', 'x']);
    expect(appLaunchArguments({}, ['--project', 'x'])).toEqual(['--project', 'x']);
  });
});
