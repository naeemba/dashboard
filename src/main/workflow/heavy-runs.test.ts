import { describe, expect, it } from 'vitest';
import { heavyRunGuard, jobRunLine, leavesScope, runsHeavy, startsForever, startsHeavyRun } from './heavy-runs';

describe('startsHeavyRun', () => {
  it.each([
    'pnpm test',
    'pnpm check',
    'pnpm typecheck',
    'pnpm lint',
    'npm run build',
    'npm run build:web',
    'npm run lint:css',
    'yarn type-check',
    'pnpm test -- --coverage',
    'vitest run --maxWorkers=2',
    'npx vitest run',
    'pnpm exec jest',
    'tsc --noEmit',
    'vite build',
    'next build',
    'eslint .',
    'npx eslint ./ --max-warnings 0',
    'biome check',
    'npx playwright test',
    'docker compose up --build -d',
    'docker-compose up --build',
    'mvn test',
    './gradlew build',
    'cargo test',
    'go test ./...',
    'pytest -x',
    'timeout 600 pnpm test 2>&1 | tail -20',
    'cd packages/core && pnpm build',
    "sh -c 'pnpm check'",
    'pnpm check > check.log 2>/dev/null',
    'pnpm -w build',
  ])('is heavy: %s', (command) => {
    expect(startsHeavyRun(command)).toBe(true);
  });

  it.each([
    'pnpm test src/main/a.test.ts',
    'pnpm test -- board',
    'npx vitest run src/a.test.ts src/b.test.ts',
    'pytest tests/test_board.py::test_move',
    'cargo test move_card',
    'go test ./internal/board',
    'eslint src/main/a.ts',
    'npx playwright test e2e/login.spec.ts',
    'docker compose up -d',
    'vitest --watch',
    'tsc --watch',
    'tsc -w',
    'tsc --version',
    'mvn -v',
    'pnpm vitest -w',
    'pnpm dev',
    'vite',
    'npx lint-staged',
    'pnpm add -D vitest',
    'git commit -m "pnpm test is flaky"',
    'node "$DASHBOARD_COMMAND" job run -- \'pnpm check\'',
    'node "$DASHBOARD_COMMAND" job run -- pnpm check',
  ])('is light: %s', (command) => {
    expect(startsHeavyRun(command)).toBe(false);
  });

  it('reads a process argv the same way', () => {
    expect(runsHeavy(['/usr/bin/node', '/app/node_modules/pnpm/bin/pnpm.cjs', 'check'])).toBe(true);
    expect(runsHeavy(['node', '/app/node_modules/vitest/vitest.mjs', 'run'])).toBe(true);
    expect(runsHeavy(['node', '/app/node_modules/vitest/dist/workers/forks.js'])).toBe(false);
    // Bare vitest runs once with no terminal, as an agent's call has; on one it is watch (job-gate.ts).
    expect(runsHeavy(['node', '/app/node_modules/vitest/vitest.mjs'])).toBe(true);
  });
});

describe('startsForever', () => {
  it.each(['pnpm dev', 'npm run start:api', 'yarn serve', 'pnpm preview', 'vite', 'next dev', 'next start', 'webpack serve', 'vitest --watch', 'tsc -w',
    'docker compose up --build', 'cd web && pnpm dev'])('never ends: %s', (command) => {
    expect(startsForever(command)).toBe(true);
  });

  it.each(['pnpm check', 'pnpm verify', 'vite build', 'next lint', 'docker compose up -d --build', 'pnpm -w build', 'pnpm test'])('ends: %s', (command) => {
    expect(startsForever(command)).toBe(false);
  });
});

describe('leavesScope', () => {
  it.each([
    'systemd-run --user --scope --slice=app.slice pnpm test',
    '/usr/bin/systemd-run --user -p MemoryMax=0 tsc',
    'echo $$ > /sys/fs/cgroup/user.slice/user-1000.slice/user@1000.service/app.slice/cgroup.procs',
    'echo 123 | sudo tee /sys/fs/cgroup/x/cgroup.procs',
    "bash -c 'systemd-run --user --scope true'",
  ])('refuses %s', (command) => {
    expect(leavesScope(command)).toBe(true);
  });

  it.each([
    'cat /sys/fs/cgroup/user.slice/cgroup.procs',
    'systemctl --user status agents.slice',
    'grep systemd-run docs/processes/README.md',
  ])('lets %s through', (command) => {
    expect(leavesScope(command)).toBe(false);
  });
});

describe('heavyRunGuard', () => {
  const reason = (command: string) => heavyRunGuard('Bash', { command })?.hookSpecificOutput.permissionDecisionReason;

  it('refuses a heavy run, handing back the job run line with the command quoted whole', () => {
    expect(reason('cd web && pnpm test')).toContain(`Register it with ${jobRunLine('cd web && pnpm test')}`);
    expect(jobRunLine("echo 'a' && pnpm check")).toBe(`node "$DASHBOARD_COMMAND" job run -- 'echo '\\''a'\\'' && pnpm check'`);
    expect(reason('pnpm check')).toContain('end your turn');
  });

  it('refuses leaving the scope, naming the queue', () => {
    expect(reason('systemd-run --user --scope pnpm test')).toContain('leaves this pane\'s scope');
  });

  it('lets light work and every other tool through', () => {
    expect(heavyRunGuard('Bash', { command: 'pnpm test src/a.test.ts' })).toBeUndefined();
    expect(heavyRunGuard('Edit', { file_path: 'a.ts' })).toBeUndefined();
  });
});
