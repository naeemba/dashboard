import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { agentLine } from '../line/agent-line';
import { LINE_VARIABLE } from '../line/line-words';
import { settingsFilePath } from '../settings/settings-store';
import { keptInMemory } from '../testing/kept-state';
import { temporaryFolder } from '../testing/temporary-folder';
import { answered } from '../workers/session-cli';
import { MESSAGE_REQUEST, messageUsage } from './message-cli';
import { runMessageProgram } from './message-program';

vi.stubGlobal('__BUILD_VERSION__', '3.0.0');

function settingsWithLimit(exchangeLimit: number): void {
  vi.stubEnv('XDG_CONFIG_HOME', temporaryFolder('message-program-'));
  const settingsFile = settingsFilePath(process.env, '/nowhere');
  mkdirSync(path.dirname(settingsFile), { recursive: true });
  writeFileSync(settingsFile, JSON.stringify({ messages: { exchangeLimit } }));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('the message command', () => {
  it('prints its usage with the limit in the settings file, as a refusal for a verb it does not have', async () => {
    vi.stubEnv(LINE_VARIABLE, undefined);
    settingsWithLimit(4);
    const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    expect(await runMessageProgram(['--help'])).toBe(0);
    expect(stdout).toHaveBeenCalledWith(`${messageUsage(4)}\n`);
    expect(await runMessageProgram(['list'])).toBe(1);
    expect(stderr).toHaveBeenCalledWith(`${messageUsage(4)}\n`);
  });

  it('asks the app for its usage in the sandbox, whatever a settings file there says', async () => {
    settingsWithLimit(4);
    const asked: string[][] = [];
    const line = agentLine({
      kept: keptInMemory(), version: '3.0.0', holds: () => true, failed: (error) => { throw error; },
      answer: async (_session, { args }) => {
        asked.push([...args]);
        return answered(messageUsage(25));
      },
    });
    try {
      vi.stubEnv(LINE_VARIABLE, (await line.for('s1'))?.words);
      const stdout = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
      const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
      expect(await runMessageProgram(['--help'])).toBe(0);
      expect(stdout.mock.calls).toEqual([[`${messageUsage(25)}\n`]]);
      expect(await runMessageProgram(['list'])).toBe(1);
      expect(stderr.mock.calls).toEqual([[`${messageUsage(25)}\n`]]);
      expect(asked).toEqual([[MESSAGE_REQUEST], [MESSAGE_REQUEST]]);
    } finally {
      line.close();
    }
  });
});
