import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LINE_VARIABLE } from '../line/line-words';
import { settingsFilePath } from '../settings/settings-store';
import { temporaryFolder } from '../testing/temporary-folder';
import { messageUsage } from './message-cli';
import { runMessageProgram } from './message-program';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('the message command', () => {
  it('prints its usage with the limit in the settings file, as a refusal for a verb it does not have', async () => {
    vi.stubEnv(LINE_VARIABLE, undefined);
    vi.stubEnv('XDG_CONFIG_HOME', temporaryFolder('message-program-'));
    const settingsFile = settingsFilePath(process.env, '/nowhere');
    mkdirSync(path.dirname(settingsFile), { recursive: true });
    writeFileSync(settingsFile, JSON.stringify({ messages: { exchangeLimit: 4 } }));
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runMessageProgram(['--help'])).toBe(0);
    expect(stdout).toHaveBeenCalledWith(`${messageUsage(4)}\n`);
    expect(await runMessageProgram(['list'])).toBe(1);
    expect(stderr).toHaveBeenCalledWith(`${messageUsage(4)}\n`);
  });
});
