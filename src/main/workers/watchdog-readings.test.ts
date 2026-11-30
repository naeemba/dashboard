import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryFolder } from '../testing/temporary-folder';
import { isPaneShell, lastWorkflowRun, shellsOfPane } from './watchdog-readings';

describe('isPaneShell', () => {
  const pane = ['DASHBOARD_PANE=2:1', 'DASHBOARD_PANE_PROJECT=/work/api'];

  it('is a shell started with -c carrying the pane and its project', () => {
    expect(isPaneShell(['/usr/bin/zsh', '-c', 'pnpm check'], () => pane, '2:1', '/work/api')).toBe(true);
  });

  // The pane's own shell, Claude and its MCP servers carry the pane too; another project's pane 2:1 is
  // a pane kept through a restart.
  it('is not the pane\'s own shell, a program, or another pane\'s shell', () => {
    expect(isPaneShell(['/usr/bin/zsh', '-l'], () => pane, '2:1', '/work/api')).toBe(false);
    expect(isPaneShell(['claude', '--resume', 'x'], () => pane, '2:1', '/work/api')).toBe(false);
    expect(isPaneShell(['/usr/bin/zsh', '-c', 'x'], () => pane, '2:2', '/work/api')).toBe(false);
    expect(isPaneShell(['/usr/bin/zsh', '-c', 'x'], () => pane, '2:1', '/work/web')).toBe(false);
  });
});

// The machine's own /proc, with a shell of a made-up pane started for it; a mac has none to read.
describe.runIf(existsSync('/proc'))('shellsOfPane', () => {
  it('counts the pane\'s shells running now, and none once they end', async () => {
    const pane = { DASHBOARD_PANE: '97:3', DASHBOARD_PANE_PROJECT: '/work/watched' };
    // A command after the sleep, as Claude Code's wrapper has, or the shell execs into the sleep.
    const child = spawn('/bin/sh', ['-c', 'sleep 30; true'], { env: { ...process.env, ...pane } });
    await new Promise((resolve) => { child.once('spawn', resolve); });
    try {
      expect(shellsOfPane('97:3', '/work/watched')).toBe(1);
      expect(shellsOfPane('97:3', '/work/other')).toBe(0);
    } finally {
      child.kill();
    }
    await new Promise((resolve) => { child.once('exit', resolve); });
    expect(shellsOfPane('97:3', '/work/watched')).toBe(0);
  });
});

describe('lastWorkflowRun', () => {
  const at = (file: string, seconds: number) => utimesSync(file, seconds, seconds);

  it('is the run whose agents wrote last, by its folder', () => {
    const root = temporaryFolder('workflow-runs');
    const transcript = path.join(root, 'session.jsonl');
    const runs = path.join(root, 'session', 'subagents', 'workflows');
    for (const [run, seconds] of [['wf_old', 100], ['wf_new', 300]] as const) {
      mkdirSync(path.join(runs, run), { recursive: true });
      const agent = path.join(runs, run, 'agent-a.jsonl');
      writeFileSync(agent, '{}\n');
      at(agent, seconds);
      at(path.join(runs, run), 50);
    }
    expect(lastWorkflowRun(transcript)).toEqual({ runId: 'wf_new', writtenAt: 300_000 });
  });

  it('is null for a session that ran no workflow', () => {
    expect(lastWorkflowRun(path.join(temporaryFolder('workflow-runs'), 'session.jsonl'))).toBeNull();
  });
});
