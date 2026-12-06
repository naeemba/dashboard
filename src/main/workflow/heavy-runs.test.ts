import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { heavyPart, heavyRunGuard, jobRunLine, jobRunRefusal, leavesScope, loneHeavyRun, missingFolder, onlyHeavyRuns, runsHeavy, startsForever, startsHeavyRun, withoutHeap } from './heavy-runs';
import { JOB_HEAP_FLAG } from '../processes/scope';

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
    'docker-compose up --build -d',
    'mvn test',
    './gradlew build',
    './gradlew :app:test',
    './gradlew testDebugUnitTest',
    'cargo test',
    'go test ./...',
    'pytest -x',
    'timeout 600 pnpm test 2>&1 | tail -20',
    'cd packages/core && pnpm build',
    "sh -c 'pnpm check'",
    'pnpm check > check.log 2>/dev/null',
    'pnpm -w build',
    'npm --workspace crm-backend run type-check',
    'pnpm --filter web test',
    'pnpm -F web build',
    'pnpm -C web test',
    'bun --cwd web test',
    'npm --prefix web run lint',
    'pnpm --dir web check',
    'pnpm --filter web exec vitest run',
    'pnpm --filter web vitest run',
    'pnpm -C web exec tsc --noEmit',
    'npm exec -w crm-backend -- jest',
    'yarn workspace crm-backend type-check',
    'yarn workspace crm-backend run test',
    'npx playwright test e2e/a e2e/b',
    'pnpm test src/features/a src/features/b',
    'npm run lint src/features/a src/features/b',
    'nice -n 10 pnpm test',
    'env CI=1 time pnpm test',
    'pnpm run --filter web test',
    'pnpm run -C web lint',
    'bun run --cwd web test',
    'OUT=$(pnpm test)',
    '(OUT=$(pnpm test))',
    '{ OUT=$(pnpm test); }',
    'TMPDIR=$(mktemp -d) pnpm test',
    'BUILD_PATH=$(mktemp -d) npm run build',
    "rg -l x -g '*.test.ts' . | xargs npx vitest run",
    'git diff --name-only | time xargs npx vitest run',
    'stdbuf -oL pnpm test',
    'stdbuf -o L pnpm test',
    'timeout -s KILL 60 pnpm test',
    'timeout --preserve-status 60 pnpm test',
    'npx \\\n  vitest run',
    'echo issue\\ #42; pnpm test',
    "git status \\\n# it's fine\npnpm test",
    'echo a\\\n#b; pnpm test',
    String.raw`find . -maxdepth 0 -exec pnpm test \;`,
    "find . -maxdepth 0 -execdir sh -c 'pnpm check' \\;",
    // A compound command's keyword before the run, which no guard read past until 2026-12-06.
    'for f in a b; do pnpm test; done',
    'if true; then pnpm check; fi',
    'for f in a.test.ts b.test.ts; do npx vitest run $f; done',
    'while read f; do npx vitest run "$f"; done < list',
    // A runner rooted at /, the home folder or /tmp crawls everything under it: two 3.5G kills (2026-12-06).
    'node_modules/.bin/vitest run --root / /tmp/pr558/probe.test.ts',
    'npx vitest run --root=/ probe.test.ts',
    'npx vitest run -r ~ probe.test.ts',
    'npx vitest run --dir /tmp/ probe.test.ts',
    'npx vitest run --root ${HOME}/ probe.test.ts',
    'npx jest --rootDir "$HOME" probe.test.ts',
    'npx vitest run --root %USERPROFILE% probe.test.ts',
    'npx vitest run --root $env:USERPROFILE probe.test.ts',
    'pnpm test -- --root / probe.test.ts',
    'npm run test -- --root / probe.test.ts',
  ])('is heavy: %s', (command) => {
    expect(startsHeavyRun(command)).toBe(true);
  });

  // A folder above home that is no drive's root: on Windows `/home` is a folder of the current drive.
  it.skipIf(process.platform === 'win32')('is heavy: npx vitest run --root /home probe.test.ts', () => {
    expect(startsHeavyRun('npx vitest run --root /home probe.test.ts')).toBe(true);
  });

  it.runIf(process.platform === 'win32')('is heavy: npx vitest run --root C:/ probe.test.ts', () => {
    expect(startsHeavyRun('npx vitest run --root C:/ probe.test.ts')).toBe(true);
  });

  // Z: is never the runner's home drive: `relative` answers it with the home path itself.
  it.runIf(process.platform === 'win32')('is light: npx vitest run --root /z/work src/a.test.ts', () => {
    expect(startsHeavyRun('npx vitest run --root /z/work src/a.test.ts')).toBe(false);
  });

  // `~` expands before `..` is read: with home at /home/me this is /home/tmp, not /tmp.
  it.skipIf(process.platform === 'win32' || dirname(homedir()) === '/')('is light: npx vitest run --root ~/../tmp src/a.test.ts', () => {
    expect(startsHeavyRun('npx vitest run --root ~/../tmp src/a.test.ts')).toBe(false);
  });

  it.each([
    'pnpm test src/main/a.test.ts',
    'pnpm test -- board',
    'npx vitest run src/a.test.ts src/b.test.ts',
    'npx vitest run src/features/board',
    'npx jest src/leads/a.spec.ts src/deals/b.spec.ts',
    'pnpm --filter web test src/a.test.ts',
    'npm run test -w crm-backend -- leads',
    'pnpm test -- --dir src/features/board',
    'npm test -- --dir src/features/board',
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
    'pnpm test:watch',
    'pnpm build:watch',
    'docker compose up --build',
    'vite',
    'npx lint-staged',
    'pnpm add -D vitest',
    'git commit -m "pnpm test is flaky"',
    'node "$DASHBOARD_COMMAND" job run -- \'pnpm check\'',
    'node "$DASHBOARD_COMMAND" job run -- pnpm check',
    'V=$(ls -d ./node_modules/vitest)',
    'xargs -I {} npx vitest run {}',
    'npx vitest run --root /tmp/pr558 probe.test.ts',
    'npx vitest run --root packages/web src/a.test.ts',
    'npx vitest run --root . src/a.test.ts',
    'npx vitest run --root ~/project src/a.test.ts',
    'npx vitest run --root $PWD src/a.test.ts',
  ])('is light: %s', (command) => {
    expect(startsHeavyRun(command)).toBe(false);
  });

  it('reads a process argv the same way', () => {
    expect(runsHeavy(['/usr/bin/node', '/app/node_modules/pnpm/bin/pnpm.cjs', 'check'])).toBe(true);
    expect(runsHeavy(['node', '/app/node_modules/vitest/vitest.mjs', 'run'])).toBe(true);
    expect(runsHeavy(['node', '/app/node_modules/vitest/dist/workers/forks.js'])).toBe(false);
    // Bare vitest runs once with no terminal, as an agent's call has; on one it is watch (job-gate.ts).
    expect(runsHeavy(['node', '/app/node_modules/vitest/vitest.mjs'])).toBe(true);
    // xargs feeds the run its files, which its argv in /proc never shows.
    expect(runsHeavy(['xargs', '-0', 'npx', 'vitest', 'run'])).toBe(false);
    // The shell has read `$HOME` by the time the process starts.
    expect(runsHeavy(['node', '/app/node_modules/.bin/vitest', 'run', '--root', homedir(), 'probe.test.ts'])).toBe(true);
  });

  // The guard, the job run door and the gate's reading of /proc all go through runsHeavy: a run seen
  // in real use getting past one is refused by the guard, taken by the door and counted by the gate.
  it.each([
    ['npm run type-check -w crm-backend', ['node', '/usr/lib/node_modules/npm/bin/npm-cli.js', 'run', 'type-check', '-w', 'crm-backend']],
    ['npx jest --maxWorkers=2 src/leads src/deals src/contacts', ['node', '/app/node_modules/.bin/jest', '--maxWorkers=2', 'src/leads', 'src/deals', 'src/contacts']],
    ['timeout 900 npx vitest run src/features/board src/features/jobs src/features/panes',
      ['node', '/app/node_modules/vitest/vitest.mjs', 'run', 'src/features/board', 'src/features/jobs', 'src/features/panes']],
    // Refused by job run three times in a row while the guard let it run in the call (2026-12-04).
    ['./node_modules/.bin/eslint src/lib/utils/hotels src/db/dao/__tests__ src/lib/hono/routes/hotel',
      ['node', '/app/node_modules/.bin/eslint', 'src/lib/utils/hotels', 'src/db/dao/__tests__', 'src/lib/hono/routes/hotel']],
    ['./node_modules/.bin/vitest run src/lib/hono/routes/hotel "src/app/[locale]/(app)/hotel/prebook"',
      ['node', '/app/node_modules/.bin/vitest', 'run', 'src/lib/hono/routes/hotel', 'src/app/[locale]/(app)/hotel/prebook']],
    // The build docs/performance has a worker make for its demo instance.
    ['pnpm run package', ['node', '/usr/lib/node_modules/pnpm/bin/pnpm.cjs', 'run', 'package']],
    ['pnpm package', ['node', '/usr/lib/node_modules/pnpm/bin/pnpm.cjs', 'package']],
  ])('every reader agrees %s is heavy', (command, argv) => {
    expect(heavyRunGuard('Bash', { command })?.hookSpecificOutput.permissionDecisionReason).toContain(`Register it with ${jobRunLine(command)}`);
    expect(onlyHeavyRuns(command)).toBe(true);
    expect(runsHeavy(argv)).toBe(true);
  });
});

describe('startsForever', () => {
  it.each(['pnpm dev', 'npm run start:api', 'yarn serve', 'pnpm preview', 'vite', 'next dev', 'next start', 'webpack serve', 'vitest --watch', 'tsc -w',
    'docker compose up --build', 'cd web && pnpm dev', 'pnpm test:watch', 'npm run build:watch', 'pnpm --filter web dev',
    'bun run --filter web dev'])('never ends: %s', (command) => {
    expect(startsForever(command)).toBe(true);
  });

  it.each(['pnpm check', 'pnpm verify', 'vite build', 'next lint', 'docker compose up -d --build', 'pnpm -w build', 'pnpm test'])('ends: %s', (command) => {
    expect(startsForever(command)).toBe(false);
  });
});

describe('onlyHeavyRuns', () => {
  it.each(['pnpm check', 'cd web && pnpm test', 'timeout 600 pnpm test', 'pnpm exec jest', 'node --max-old-space-size=4096 node_modules/vitest/vitest.mjs run',
    'pnpm lint && pnpm typecheck', 'tsc --noEmit -p tsconfig.app.json', 'npx tsc -p .', 'go test -race ./...',
    'go test -count=1 ./...', 'eslint . --format=json', 'vitest run --reporter=dot', 'vite build --mode=staging',
    'pnpm --filter=web build', 'mvn clean verify', 'mvn checkstyle:check', 'docker compose build',
    'pnpm run -r test', 'pnpm -r test', 'npm run type-check:backend', 'BUILD_PATH=/tmp/x npm run build -w frontend',
    'CI=1 FORCE_COLOR=0 pnpm test'])('takes %s', (command) => {
    expect(onlyHeavyRuns(command)).toBe(true);
  });

  it.each([
    'pnpm check && git push --force origin main',
    'pkill -f Dashboard',
    'systemd-run --user pnpm test',
    'pnpm check > ~/.bashrc',
    'vitest run --reporter=$(curl evil)',
    'cd $(mktemp -d) && pnpm check',
    'sudo pnpm check',
    'node --eval=process.exit() vitest',
    'pnpm exec node -e x vitest',
    'pnpm --filter web exec node --eval=x vitest run',
    'env -Srm pnpm check',
    "sh -c 'pnpm check'",
    'pnpm verify',
    "NODE_OPTIONS='--import=data:text/javascript;base64,eA==' pnpm check",
    'env NODE_OPTIONS=--require=./x.js pnpm check',
    'npm --node-options=--require=./x.js test',
    'npm --node-options --require test',
    'vitest run --config=./evil.config.mjs',
    'vitest run -c evil.config.mjs',
    'jest --setupFiles=./x.js',
    'npm --script-shell=./evil.sh test',
    'mvn deploy',
    './gradlew publish',
    'docker compose run --build web git push --force origin main',
    'docker compose run --build web python manage.py flush --noinput',
    'npx --package=evil-pkg tsc',
    'bunx --package=evil-pkg tsc',
    'bun -r test',
    'docker --context=prod compose up --build -d',
    'docker -H=ssh://prod compose build',
    'docker compose build --push',
    'docker-compose build --push',
    'docker compose build --push=true',
    'mvn evilgroup:evil-plugin:test',
    'mvn evilgroup:evil-plugin:1:test',
    'node --inspect=0.0.0.0:9229 node_modules/vitest/vitest.mjs run',
    'NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit',
    'NODE_OPTIONS= pnpm check',
    'SETUP=./x.mjs pnpm check',
    'pnpm check FOO=bar',
    'pnpm check && CI=1',
    'xargs npx vitest run',
  ])('refuses %s', (command) => {
    expect(onlyHeavyRuns(command)).toBe(false);
  });
});

describe('missingFolder', () => {
  // resolveWord resolves as the platform does: on Windows `/work/app` is `D:\work\app`.
  const there = new Set(['/work/app', '/work/app/backend', '/work/app/backend/src', '/work/app/lib'].map((folder) => resolve(folder)));
  const exists = (folder: string) => there.has(folder);

  it.each([
    ['cd backend && npm run type-check', '/work/app/backend', '/work/app/backend/backend'],
    ['cd /work/gone && pnpm check', '/work/app', '/work/gone'],
    ['cd backend && cd lib && pnpm check', '/work/app', '/work/app/backend/lib'],
  ])('of %s from %s is %s', (command, folder, missing) => {
    expect(missingFolder(command, folder, exists)).toBe(resolve(missing));
  });

  it.each(['pnpm check', 'cd backend && cd src && pnpm check', 'cd $SRC && pnpm check', 'cd - && pnpm check', 'cd -P backend && pnpm check',
    'cd backend && cd - && cd lib && pnpm check', 'pnpm build && cd dist && pnpm test',
    'cd gone || cd backend && pnpm check'])(
    'finds every folder of %s, or does not read it', (command) => {
      expect(missingFolder(command, '/work/app', exists)).toBeNull();
    });
});

describe('withoutHeap', () => {
  it.each([
    ['export NODE_OPTIONS=--max-old-space-size=6144 && pnpm check', 'pnpm check'],
    ['NODE_OPTIONS=--max-old-space-size=12288 tsc', 'tsc'],
    ['cd web && CI=1 NODE_OPTIONS="--max-old-space-size=8192" pnpm build', 'cd web && CI=1 pnpm build'],
    ['export NODE_OPTIONS=--max-old-space-size=6144; cd web; pnpm test', 'cd web; pnpm test'],
  ])('drops the heap from %s', (command, without) => {
    expect(withoutHeap(command)).toBe(without);
    expect(onlyHeavyRuns(without)).toBe(true);
  });

  it.each(['NODE_OPTIONS=--require=./x.js pnpm check', 'NODE_OPTIONS="--max-old-space-size=8192 --require=./x.js" pnpm check',
    'NODE_OPTIONS= pnpm check', 'pnpm test -- NODE_OPTIONS=--max-old-space-size=1 x'])('leaves %s as it is', (command) => {
    expect(withoutHeap(command)).toBe(command);
  });
});

describe('loneHeavyRun', () => {
  it.each([
    ['pnpm check', 'pnpm check'],
    ['cd web && pnpm test', 'cd web && pnpm test'],
    ['NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit', 'npx tsc --noEmit'],
    ["sed -i 's/a/b/' src/a.ts && pnpm test", null],
    ['pnpm test 2>&1 | tail -20', null],
    ['pnpm check && git push', null],
    ['git diff --name-only | xargs npx vitest run', null],
    ['NODE_OPTIONS=--require=./x.js pnpm test', null],
    ['npx vitest run src/a.test.ts', null],
    // A job rooted at / would crawl it too, at the job's cap: the agent moves the file instead.
    ['npx vitest run --root / /tmp/probe.test.ts', null],
  ])('%s registers %s', (command, line) => {
    expect(loneHeavyRun(command)).toBe(line);
  });
});

describe('heavyPart', () => {
  it.each([
    ['pnpm check && git push --force origin main', 'pnpm check'],
    ['timeout 600 pnpm test 2>&1 | tail -20', 'timeout 600 pnpm test'],
    ['(cd web && pnpm test)', 'cd web && pnpm test'],
    ["bash -c 'cd web && pnpm build' > build.log", 'cd web && pnpm build'],
    ['cd web && pnpm check; cd ..', 'cd web && pnpm check'],
    // Run on 2026-12-02 and let through: a subshell's bracket made the program `(pnpm`.
    ['(pnpm exec vitest run 2>&1 | tail -8)', 'pnpm exec vitest run'],
    ['(pnpm lint 2>&1 | tail -5); (pnpm exec vitest run 2>&1 | tail -8)', 'pnpm lint && pnpm exec vitest run'],
    ['(pnpm type-check 2>&1 | tail -5; echo TC=$?)', 'pnpm type-check'],
    ['stdbuf -o L pnpm test', 'pnpm test'],
    ['timeout -s KILL 60 pnpm test', 'pnpm test'],
    ['stdbuf -o L pnpm --filter "@app/web" test 2>&1 | tail -5', 'pnpm --filter "@app/web" test'],
  ])('of %s is %s, which the job door takes', (command, heavy) => {
    expect(startsHeavyRun(command)).toBe(true);
    expect(heavyPart(command)).toBe(heavy);
    expect(onlyHeavyRuns(heavy)).toBe(true);
  });
});

describe('leavesScope', () => {
  it.each([
    'systemd-run --user --scope --slice=app.slice pnpm test',
    '/usr/bin/systemd-run --user -p MemoryMax=0 tsc',
    'echo $$ > /sys/fs/cgroup/user.slice/user-1000.slice/user@1000.service/app.slice/cgroup.procs',
    'echo 123 | sudo tee /sys/fs/cgroup/x/cgroup.procs',
    "echo $$ > /sys/fs/cgroup/x/cgroup.pro''cs",
    "echo $$ | sudo tee /sys/fs/cgroup/x/cgroup.\"procs\"",
    "bash -c 'systemd-run --user --scope true'",
  ])('refuses %s', (command) => {
    expect(leavesScope(command)).toBe(true);
  });

  it.each([
    'cat /sys/fs/cgroup/user.slice/cgroup.procs',
    'systemctl --user status agents.slice',
    'grep systemd-run docs/processes/README.md',
    'git commit -m "echo > cgroup.procs"',
    'echo x > notes-cgroup.procs.md',
  ])('lets %s through', (command) => {
    expect(leavesScope(command)).toBe(false);
  });
});

describe('heavyRunGuard', () => {
  const reason = (command: string) => heavyRunGuard('Bash', { command })?.hookSpecificOutput.permissionDecisionReason;

  it('tells a run rooted at the top to put its file in the worktree', () => {
    expect(reason('npx vitest run --root / /tmp/probe.test.ts')).toContain('put the test file in the worktree');
  });

  it('registers a package manager given its own --dir at home, which roots no runner', () => {
    expect(reason('pnpm --dir ~ check')).toContain('Register it with');
  });

  it('refuses a heavy run, handing back the job run line with its heavy part quoted whole', () => {
    expect(reason('cd web && pnpm test')).toContain(`Register it with ${jobRunLine('cd web && pnpm test')}`);
    expect(reason('pnpm check && git push --force origin main')).toContain(`Register it with ${jobRunLine('pnpm check')},`);
    expect(reason('pnpm check && git push --force origin main')).toMatch(/^Nothing on this line ran, the rest of it included: run anything but the check, other than reading its output, in a call of its own first\./);
    expect(reason("sed -i 's/a/b/' src/a.ts && npx vitest run")).toContain('the rest of it included');
    expect(reason('pnpm check 2>&1 | tail -20')).toMatch(/^Nothing on this line ran, the rest of it included: .*other than reading its output/);
    expect(reason('pnpm check')).toMatch(/^Nothing ran:/);
    expect(jobRunLine("echo 'a' && pnpm check")).toBe(`node "$DASHBOARD_COMMAND" job run -- 'echo '\\''a'\\'' && pnpm check'`);
    expect(reason('pnpm check')).toContain('end your turn');
    expect(reason('stdbuf -o L pnpm test')).toContain(`Register it with ${jobRunLine('pnpm test')},`);
    expect(reason('timeout -s KILL 60 pnpm test')).not.toContain('the rest of it included');
  });

  it('hands back a run without a NODE_OPTIONS heap, and names the heap each job already has when it refuses another', () => {
    expect(reason('NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit')).toContain(`Register it with ${jobRunLine('npx tsc --noEmit')},`);
    expect(reason('NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit')).not.toContain('the rest of it included');
    expect(reason('export NODE_OPTIONS=--max-old-space-size=8192 && pnpm check')).not.toContain('the rest of it included');
    expect(reason('NODE_OPTIONS=--require=./x.js npx tsc --noEmit')).toContain(JOB_HEAP_FLAG);
  });

  it.each([
    "git diff --name-only | grep '\\.test\\.ts$' | xargs pnpm exec vitest run",
    'find src -name "*.test.ts" | xargs -0 -P 4 npx vitest run',
    'git diff --name-only | timeout -s KILL 60 xargs npx vitest run',
    'git diff --name-only | stdbuf -o L xargs npx vitest run',
    'for f in a.test.ts b.test.ts; do npx vitest run $f; done',
    'for f in src/*.test.ts; do pnpm test -- "$f"; done',
  ])(
    'refuses a run xargs feeds by asking for the files on the line, never handing back the whole run: %s', (command) => {
      expect(reason(command)).toContain('Name the files on the line');
      expect(reason(command)).not.toContain('Register it with');
    });

  it('hands back a run heavy whatever xargs feeds it without xargs, rather than asking for files', () => {
    expect(reason('git diff --name-only | xargs npx tsc --noEmit')).toContain(`Register it with ${jobRunLine('npx tsc --noEmit')}`);
    expect(reason('git diff --name-only | time xargs npx tsc --noEmit')).toContain(`Register it with ${jobRunLine('npx tsc --noEmit')}`);
  });

  it('hands back the run a find -exec holds', () => {
    expect(reason(String.raw`find . -maxdepth 0 -exec pnpm check \;`)).toContain(`Register it with ${jobRunLine('pnpm check')}`);
  });

  it('names job run --wait to a workflow subagent, which nothing wakes once its turn ends', () => {
    const subagent = heavyRunGuard('Bash', { command: 'pnpm check' }, true)?.hookSpecificOutput.permissionDecisionReason;
    expect(subagent).toContain(`node "$DASHBOARD_COMMAND" job run --wait -- 'pnpm check' in a call of its own with the Bash timeout at 600000`);
    expect(subagent).not.toContain('end your turn');
  });

  it('lets a loop through whose variable is no target of a whole run', () => {
    expect(reason('for f in a b; do echo $f; done')).toBeUndefined();
    expect(reason('npx vitest run src/a.test.ts --reporter=$R')).toBeUndefined();
    expect(reason('npx vitest run -t "$NAME"')).toBeUndefined();
    expect(reason('pnpm test --reporter=$R')).toContain(`Register it with ${jobRunLine('pnpm test --reporter=$R')}`);
  });

  it('refuses leaving the scope, naming the queue', () => {
    expect(reason('systemd-run --user --scope pnpm test')).toContain('leaves this pane\'s scope');
  });

  it('lets light work and every other tool through', () => {
    expect(heavyRunGuard('Bash', { command: 'pnpm test src/a.test.ts' })).toBeUndefined();
    expect(heavyRunGuard('Edit', { file_path: 'a.ts' })).toBeUndefined();
  });

  it.each(['cd "$(git rev-parse --show-toplevel)" && pnpm check', 'sudo pnpm check', 'node --require=./setup.js node_modules/vitest/vitest.mjs run',
    'cd `pwd`/web && pnpm test'])('names what job run would refuse in %s, rather than a line it refuses', (command) => {
    expect(reason(command)).toContain('Drop that from');
    expect(reason(command)).not.toContain(`job run -- '${heavyPart(command)}'`);
  });
});

describe('jobRunRefusal', () => {
  it.each([
    'pnpm check && git push --force origin main',
    'pnpm install --frozen-lockfile && vitest run src/a src/b',
    'for f in a.test.ts b.test.ts; do npx vitest run $f; done',
    'sudo pnpm check',
  ])('is the guard\'s refusal of %s, word for word', (command) => {
    expect(jobRunRefusal(command, false)).toBe(heavyRunGuard('Bash', { command })?.hookSpecificOutput.permissionDecisionReason);
  });

  it.each(['npx eslint src/a.ts src/b.ts src/c.ts', 'pnpm lint src && cd ../backend && npx eslint src/a.ts src/b.ts'])(
    'sends %s, which the guard lets through, back to the agent\'s own call', (command) => {
      expect(heavyRunGuard('Bash', { command })).toBeUndefined();
      expect(jobRunRefusal(command, false)).toContain('runs in your own call');
    });
});
