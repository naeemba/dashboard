import { describe, expect, it } from 'vitest';
import { BOARD_GUARD_HOOKS, boardGuard, WORKER_GUARD_HOOKS, writesBoard } from './board-guard';
import { JOB_RUN_TOOL } from '../workflow/job-wait-guard';

const card = '/work/app/.dashboard/board/cards/0f6a2c5e.json';

describe('writesBoard', () => {
  it.each([
    ['Edit', { file_path: card }],
    ['Write', { file_path: '/work/app/.dashboard/board/columns.json' }],
    ['Write', { file_path: 'C:\\work\\app\\.dashboard\\board\\cards\\a.json' }],
    ['Edit', { file_path: '/work/app/.dashboard/board.json' }],
    ['NotebookEdit', { notebook_path: '.dashboard/board/cards/a.json' }],
    ['Edit', { file_path: '/work/app/.dashboard/board/cards/0f6a2c5e-a-card.md' }],
    ['Write', { file_path: '/work/app/.dashboard/board/archive/2026-12/0f6a2c5e-a-card.md' }],
  ])('refuses %s of a board file', (tool, input) => {
    expect(writesBoard(tool, input, '/work/app')).toBe(true);
  });

  it.each([
    ['Edit', { file_path: '/work/app/.dashboard/notes.md' }],
    ['Write', { file_path: '/work/app/.dashboard/CLAUDE.md' }],
    ['Edit', { file_path: '/work/app/.dashboard/board.json.broken' }],
    ['Edit', { file_path: '/work/app/src/main/board/board-store.ts' }],
    ['Read', { file_path: card }],
    ['Edit', { notebook_path: card }],
    ['Write', null],
  ])('lets %s of anything else through', (tool, input) => {
    expect(writesBoard(tool, input, '/work/app')).toBe(false);
  });

  it.each([
    `echo '{}' > ${card}`,
    'jq . a.json >> .dashboard/board/cards/a.json',
    'cat x | tee .dashboard/board/columns.json',
    'cat x | tee -a ".dashboard/board/columns.json"',
    "sed -i 's/Doing/Done/' .dashboard/board/cards/a.json",
    "sed -E -i.bak -e 's/a b/c/' ./.dashboard/board.json",
    'mv tmp.json .dashboard/board/cards/a.json',
    'mv .dashboard/board/cards/0f6a2c5e-a-card.md .dashboard/board/archive/2026-12/',
    "sed -i 's/Done/Doing/' .dashboard/board/archive/2026-12/0f6a2c5e-a-card.md",
    'cd .dashboard/board && cp ../../a.json cards/',
    "bash <<'EOF'\necho {} > .dashboard/board/cards/a.json\nEOF",
    'x=$((1<<n))\necho {} > .dashboard/board/cards/a.json',
    "bash -o pipefail <<'EOF'\necho {} > .dashboard/board/cards/a.json\nEOF",
    "time sed -i 's/Doing/Done/' .dashboard/board/cards/a.json",
    'time -ao.dashboard/board/cards/a.json ls',
    'stdbuf -oL tee .dashboard/board/columns.json',
    'ls .dashboard/board/cards | xargs -I{} sed -i s/a/b/ .dashboard/board/cards/{}',
    'printf a | xargs -0 tee .dashboard/board/cards/a.json',
    "find .dashboard/board -name '*.json' -exec sed -i 's/Doing/Done/' {} +",
    'find -L .dashboard/board/cards -name a.json -exec rm {} \\;',
    'find .dashboard/board/cards -name a.json -delete',
    'rm -rf .dashboard/board',
  ])('refuses the shell writing a board file: %s', (command) => {
    expect(writesBoard('Bash', { command }, '/work/app')).toBe(true);
  });

  it.each([
    `cat ${card}`,
    'jq .column .dashboard/board/cards/a.json > /tmp/column',
    'git checkout origin/main -- .dashboard/',
    'git add -A -- .dashboard/board && git commit -m "board: move"',
    'node "$DASHBOARD_BOARD" move a Done 2>&1',
    'echo hi > .dashboard/notes.md',
    "sed -n '1p' .dashboard/board/cards/a.json",
    'git commit -m "board: echo x > .dashboard/board/cards/a.json"',
    'time cat .dashboard/board/cards/a.json',
    'ls .dashboard/board/cards | xargs -I{} cat .dashboard/board/cards/{}',
    "find .dashboard/board -name '*.json' -exec jq .column {} +",
  ])('lets the shell read the board: %s', (command) => {
    expect(writesBoard('Bash', { command }, '/work/app')).toBe(false);
  });
});

describe('boardGuard', () => {
  it('denies with the board command named, and says nothing otherwise', () => {
    const output = boardGuard('Edit', { file_path: card }, '$DASHBOARD_BOARD', '/work/app');
    expect(output?.hookSpecificOutput.permissionDecision).toBe('deny');
    expect(output?.hookSpecificOutput.permissionDecisionReason).toContain('node "$DASHBOARD_BOARD"');
    expect(boardGuard('Edit', { file_path: '/work/app/README.md' }, '$DASHBOARD_BOARD', '/work/app')).toBeUndefined();
  });
});

// Without the tool in a `--jobs` matcher, a subagent's job_run call never reaches the job-wait guard.
describe('the guard hooks', () => {
  it('send the job_run tool to the --jobs entry before a call, never after one', () => {
    const jobsMatcher = (entries: readonly { matcher: string; hooks: readonly { command: string }[] }[]) =>
      entries.find((entry) => entry.hooks[0].command.includes('--jobs'))?.matcher.split('|');
    expect(jobsMatcher(BOARD_GUARD_HOOKS.PreToolUse)).toContain(JOB_RUN_TOOL);
    expect(jobsMatcher(WORKER_GUARD_HOOKS.PreToolUse)).toContain(JOB_RUN_TOOL);
    expect(jobsMatcher(BOARD_GUARD_HOOKS.PostToolUseFailure)).not.toContain(JOB_RUN_TOOL);
  });
});
