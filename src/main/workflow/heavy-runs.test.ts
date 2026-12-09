import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { heavyPart, heavyRunGuard, jobRunLine, jobRunRefusal, leavesScope, loneHeavyRun, missingFolder, onlyChecks, runsHeavy, startsForever, startsHeavyRun, withoutHeap } from './heavy-runs';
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
    'npx playwright test e2e/a e2e/b e2e/c e2e/d',
    'pnpm test src/features/a src/features/b src/features/c src/features/d',
    'npm run lint src/features/a src/features/b src/features/c src/features/d',
    // The project's root or a source root is the whole run, however it is written (jobs-decision-13).
    'npx vitest run .',
    'npx vitest run src',
    'npx vitest run ./features lib/payees',
    'npx eslint src/',
    'npx eslint lib/payees /',
    'npx vitest run --root .',
    // A root option's value is where the runner starts in any spelling, never a target.
    'npx vitest run --root web',
    'npx vitest run -r web',
    'npx vitest run --dir src',
    // A source root after a flag that takes no value is still the source root.
    'npx eslint --fix src',
    'npx eslint --cache src',
    'npx jest --verbose src',
    'npx vitest run --coverage src',
    'pytest -x tests',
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
    'npx vitest run --root ./web src/a.test.ts',
    // A bare source root after a flag that takes a value is that value: a filter, not the source root.
    'pytest -k test tests/test_a.py',
    'npx vitest run --project app src/a.test.ts',
    'pytest --rootdir . tests/test_a.py',
    // To cargo `-r` is --release, and the word after it the test's name.
    'cargo test -r moves_a_card',
    // Up to three folders with any files is the rerun of what an edit touched: 25 of 32 refusals on
    // 2026-12-06 and -07 were these, from the friction log.
    'npx vitest run lib/payees lib/balance 2>&1 | tail -4',
    'npx vitest run features/dashboard features/notebook',
    'npx vitest run lib/monthly lib/balance utils/date.test.ts',
    'pnpm eslint lib/netWorth app/api/net-worth features/netWorth features/dashboard/Dashboard.utils.ts',
    'npx vitest run features/notebook features/dashboard && npx eslint features/notebook features/dashboard utils/totalLines.ts',
    './node_modules/.bin/vitest run src/features/experience/actions.test.ts src/lib/server/experiences src/lib/hono/routes/attraction src/lib/hono/routes/experiences',
    './node_modules/.bin/vitest run src/lib/hono/routes/hotel "src/app/[locale]/(app)/hotel/prebook"',
    'npx vitest run board',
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
    ['npx jest --maxWorkers=2 src/leads src/deals src/contacts src/users', ['node', '/app/node_modules/.bin/jest', '--maxWorkers=2', 'src/leads', 'src/deals', 'src/contacts', 'src/users']],
    // Refused on 2026-12-07: four folders, more than a targeted run names.
    ['npx vitest run lib/transactions features/budgets features/recurring features/transactions/entry',
      ['node', '/app/node_modules/vitest/vitest.mjs', 'run', 'lib/transactions', 'features/budgets', 'features/recurring', 'features/transactions/entry']],
    ['./node_modules/.bin/eslint src/lib/utils/hotels src/db/dao/__tests__ src/lib/hono/routes/hotel src/lib/hono/routes/booking',
      ['node', '/app/node_modules/.bin/eslint', 'src/lib/utils/hotels', 'src/db/dao/__tests__', 'src/lib/hono/routes/hotel', 'src/lib/hono/routes/booking']],
    ['./node_modules/.bin/eslint src',
      ['node', '/app/node_modules/.bin/eslint', 'src']],
    // The build docs/performance has a worker make for its demo instance.
    ['pnpm run package', ['node', '/usr/lib/node_modules/pnpm/bin/pnpm.cjs', 'run', 'package']],
    ['pnpm package', ['node', '/usr/lib/node_modules/pnpm/bin/pnpm.cjs', 'package']],
  ])('every reader agrees %s is heavy', (command, argv) => {
    expect(heavyRunGuard('Bash', { command })?.hookSpecificOutput.permissionDecisionReason).toContain(`Register it with ${jobRunLine(command)}`);
    expect(onlyChecks(command)).toBe(true);
    expect(runsHeavy(argv)).toBe(true);
  });
});

describe('startsForever', () => {
  it.each(['pnpm dev', 'npm run start:api', 'yarn serve', 'pnpm preview', 'vite', 'next dev', 'next start', 'webpack serve', 'vitest --watch', 'tsc -w',
    'docker compose up --build', 'cd web && pnpm dev', 'pnpm test:watch', 'npm run build:watch', 'pnpm --filter web dev',
    'bun run --filter web dev'])('never ends: %s', (command) => {
    expect(startsForever(command)).toBe(true);
  });

  it.each(['pnpm check', 'pnpm verify', 'vite build', 'next lint', 'docker compose up -d --build', 'pnpm -w build', 'pnpm test',
    'npx vitest related --run src/a.ts'])('ends: %s', (command) => {
    expect(startsForever(command)).toBe(false);
  });
});

describe('onlyChecks', () => {
  it.each(['pnpm check', 'cd web && pnpm test', 'timeout 600 pnpm test', 'pnpm exec jest', 'node --max-old-space-size=4096 node_modules/vitest/vitest.mjs run',
    'pnpm lint && pnpm typecheck', 'tsc --noEmit -p tsconfig.app.json', 'npx tsc -p .', 'go test -race ./...',
    'go test -count=1 ./...', 'eslint . --format=json', 'vitest run --reporter=dot', 'vite build --mode=staging',
    'pnpm --filter=web build', 'mvn clean verify', 'mvn checkstyle:check', 'docker compose build',
    'pnpm run -r test', 'pnpm -r test', 'npm run type-check:backend', 'BUILD_PATH=/tmp/x npm run build -w frontend',
    'CI=1 FORCE_COLOR=0 pnpm test'])('takes %s', (command) => {
    expect(onlyChecks(command)).toBe(true);
  });

  // From the friction log (2026-12-06): a chain with one whole run was refused four times in 71 s, and a
  // `vitest related` the agent chose to queue ran 90 s in its own call, twice (jobs-decision-14).
  it.each(['npx tsc --noEmit -p . && npx eslint features/budgets/BudgetsView.test.tsx',
    `npx vitest related --run ${Array.from({ length: 60 }, (_, at) => `src/f${at}.ts`).join(' ')}`,
    'npx eslint src/a.ts src/b.ts src/c.ts', 'npx vitest run lib/payees lib/balance',
    'pnpm lint src/main && cd ../backend && npx eslint src/a.ts src/b.ts', 'python3 -m pytest tests/test_a.py'])('takes %s, a targeted run included', (command) => {
    expect(onlyChecks(command)).toBe(true);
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
    'python3 tech_news.py --check',
    'npx tsc --noEmit && python3 tech_news.py --check',
    'npx tsc --noEmit && sed -i s/a/b/ x.ts',
    'npx tsc --version',
  ])('refuses %s', (command) => {
    expect(onlyChecks(command)).toBe(false);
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
    expect(onlyChecks(without)).toBe(true);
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
    ['npx tsc --noEmit -p . && npx eslint features/budgets/BudgetsView.test.tsx', 'npx tsc --noEmit -p . && npx eslint features/budgets/BudgetsView.test.tsx'],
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
    // A cd ends with its subshell or sh -c: the line ran the root suite, not web's.
    ['(cd web && sed -i s/a/b/ x.ts) && pnpm test', 'pnpm test'],
    ["bash -c 'cd web && sed -i s/a/b/ x.ts' && pnpm test", 'pnpm test'],
    ['(\ncd web\nsed -i s/a/b/ x.ts\n) && pnpm test', 'pnpm test'],
    ['(cd web && pnpm test && cd ..)', 'cd web && pnpm test'],
    // A cd behind `time (` is handed back from its verb on, its bracket from the subshell (#603).
    ['sed -i s/a/b/ x.ts && time (cd web && pnpm test)', 'cd web && pnpm test'],
    ['time ( cd web && pnpm test ) && pnpm lint', '(cd web && pnpm test) && pnpm lint'],
    ['(cd web && pnpm test) && pnpm lint', '(cd web && pnpm test) && pnpm lint'],
    ['pnpm lint && (cd web && pnpm test)', 'pnpm lint && (cd web && pnpm test)'],
    // A bracket in quotes closes no subshell: the run is still in web.
    ['(cd web && sed -i "s/a)/b/" x.ts && pnpm test) > out.log', 'cd web && pnpm test'],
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
    expect(onlyChecks(heavy)).toBe(true);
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

  it('hands back a line job run takes as it is, a targeted run beside the whole one, whole', () => {
    const chain = 'npx tsc --noEmit -p . && npx eslint features/budgets/BudgetsView.test.tsx';
    expect(reason(chain)).toContain(`Register it with ${jobRunLine(chain)},`);
    expect(reason(chain)).not.toContain('only once the job has ended');
  });

  it('reads a heredoc body as text, and a body fed to a shell as its script (#603)', () => {
    expect(reason("cat > notes.md <<'EOF'\ncd web && pnpm test\nEOF\nnpx vitest run src/a.test.ts")).toBeUndefined();
    expect(reason("cat > notes.md <<'EOF'\ncd web && pnpm test\nEOF\npnpm lint")).toContain(`Register it with ${jobRunLine('pnpm lint')},`);
    expect(reason("bash <<'EOF'\ncd web && pnpm test\nEOF")).toContain(`Register it with ${jobRunLine('cd web && pnpm test')},`);
    // A heredoc's opener is never handed back without its body: run as shown, it would write an empty file.
    expect(reason("cat > notes.md <<'EOF'\nhello\nEOF\npnpm lint")).not.toContain("Run `cat > notes.md <<'EOF'` first");
    // After the run it is kept, said to run with its body, so a commit never goes in before the check.
    expect(reason("pnpm lint && cat > notes.md <<'EOF'\nhello\nEOF")).toContain(
      "Run `cat > notes.md <<'EOF'`, with its heredoc body as you wrote it, only once the job has ended",
    );
    expect(reason(`pnpm check && git commit -m "$(cat <<'EOF'\nfix things\nEOF\n)"`)).toContain(', with its heredoc body as you wrote it, only once the job has ended');
    // One fed to a shell is left out after the run too: its body is handed back already, and would run twice.
    expect(reason("pnpm lint\nbash <<'EOF'\ngit add . && git commit -m x\nEOF")).toContain('Run `git add . && git commit -m x` only once the job has ended');
    expect(reason("pnpm lint && bash <<'EOF'\necho hi\nEOF")).toContain('Run `echo hi` only once the job has ended');
    // Only a closing line after the opener makes it one: a `b` line before it closes nothing.
    expect(reason('echo x\nb\npnpm check && git commit -m "a << b"')).toContain('Run `git commit -m "a << b"` only once the job has ended');
    // A `<<` inside quotes opens no heredoc: the part is handed back on either side as usual.
    expect(reason('pnpm check && git commit -m "a << b"')).toContain('Run `git commit -m "a << b"` only once the job has ended');
    expect(reason('git commit -m "a << b" && pnpm check')).toContain('Run `git commit -m "a << b"` first');
    expect(reason("bash <<'EOF'\ncd web && pnpm test\nEOF")).not.toContain('first, in a call of its own');
    // A heredoc nested in a body fed to a shell is text too.
    expect(reason("bash <<'EOF'\ncat > x <<'IN'\npnpm test\nIN\nEOF\nnpx vitest run a.test.ts")).toBeUndefined();
  });

  it('refuses a heavy run, handing back the job run line with its heavy part quoted whole', () => {
    expect(reason('cd web && pnpm test')).toContain(`Register it with ${jobRunLine('cd web && pnpm test')}`);
    expect(reason('pnpm check && git push --force origin main')).toContain(`Register it with ${jobRunLine('pnpm check')},`);
    // A push after the check waits for the job: run first, it would go out unchecked.
    expect(reason('pnpm check && git push --force origin main')).toMatch(/^Nothing on this line ran, `git push --force origin main` included: `pnpm check` is a whole run, as it names no file, filter or folder\. .* Run `git push --force origin main` only once the job has ended, never before it\. Register it with /);
    expect(reason('pnpm check && git push --force origin main')).not.toContain('first, in a call of its own');
    // An edit before the check runs first, with the cd that sets its folder.
    expect(reason('cd web && sed -i s/a/b/ x.ts && pnpm test')).toContain('Run `cd web && sed -i s/a/b/ x.ts` first, in a call of its own, as you wrote it. Register it with');
    // One in a subshell that closed before the run keeps its brackets, or its call leaves the session in web.
    expect(reason('(cd web && sed -i s/a/b/ x.ts) && pnpm test')).toContain(`Run \`(cd web && sed -i s/a/b/ x.ts)\` first, in a call of its own, as you wrote it. Register it with ${jobRunLine('pnpm test')}`);
    // A cd behind `time (` runs first as balanced brackets, not as `(time (cd web && …)` (#603).
    expect(reason('time (cd web && sed -i s/a/b/ x.ts) && pnpm test')).toContain('Run `(cd web && sed -i s/a/b/ x.ts)` first, in a call of its own');
    // A subshell the run stands in keeps its brackets, and onlyChecks takes it as the job.
    expect(reason('sed -i s/a/b/ x.ts && (cd web && pnpm test) && pnpm lint')).toContain(`Register it with ${jobRunLine('(cd web && pnpm test) && pnpm lint')}`);
    expect(reason('(cd web && sed -i s/a/b/ x.ts && pnpm test)')).toContain('Run `cd web && sed -i s/a/b/ x.ts` first, in a call of its own');
    expect(reason('sed -i s/a/b/ x.ts && pnpm check && git push')).toContain('Run `sed -i s/a/b/ x.ts` first, in a call of its own, as you wrote it. Run `git push` only once the job has ended, never before it. Register it with');
    // What stood after the run keeps that cd too: the refused call never moved there.
    expect(reason('cd web && pnpm test && sed -i s/a/b/ x.ts')).toContain('Run `cd web && sed -i s/a/b/ x.ts` only once the job has ended, never before it. Register it with');
    expect(reason('cd web && pnpm test && sed -i s/a/b/ x.ts')).not.toContain('first, in a call of its own');
    // A cd inside a subshell or a sh -c ends with it, so what stands after is not moved there.
    expect(reason('(cd web && pnpm test) && git add .')).toContain('Run `git add .` only once the job has ended');
    expect(reason("bash -c 'cd web && pnpm test' && git add .")).toContain('Run `git add .` only once the job has ended');
    expect(reason('(cd web && sed -i s/a/b/ x.ts) && pnpm test && git add .')).toContain('Run `git add .` only once the job has ended');
    expect(reason('(cd web && pnpm test && git add .)')).toContain('Run `cd web && git add .` only once the job has ended');
    expect(reason('(cd web && echo $(date) && pnpm test && git add .)')).toContain('Run `cd web && git add .` only once the job has ended');
    // One that closes after the run, or opens after it, keeps its brackets and moves nothing past them.
    expect(reason('(cd web && pnpm test && pnpm lint) && git add . && git commit -m x')).toContain('Run `git add . && git commit -m x` only once the job has ended');
    expect(reason('(cd web && pnpm test && echo done) && git add .')).toContain('Run `(cd web && echo done) && git add .` only once the job has ended');
    expect(reason("bash -c 'cd web && pnpm test && echo hi' && git add .")).toContain('Run `(cd web && echo hi) && git add .` only once the job has ended');
    expect(reason('pnpm test && (cd web && sed -i s/a/b/ x.ts) && git add .')).toContain('Run `(cd web && sed -i s/a/b/ x.ts) && git add .` only once the job has ended');
    // A `$( … )` closed inside a part closes no subshell, and cancels no `)` of one.
    expect(reason('(cd web && sed -i "s/v/$(date +%F)/" x.ts) && pnpm test && git add .')).toContain('Run `git add .` only once the job has ended');
    expect(reason('(cd web && echo $(date) x) && pnpm test && git add .')).toContain('Run `git add .` only once the job has ended');
    // The opening quotes the rest once, in the line's order.
    expect(reason('cd web && sed -i s/a/b/ x.ts && pnpm check && git push')).toContain('Nothing on this line ran, `cd web && sed -i s/a/b/ x.ts && git push` included');
    // A cd alone goes with the run handed back.
    expect(reason('cd web && pnpm test')).toMatch(/^Nothing ran:/);
    expect(reason("sed -i 's/a/b/' src/a.ts && npx vitest run")).toMatch(/^Nothing on this line ran, `sed -i 's\/a\/b\/' src\/a\.ts` included: `npx vitest run` is a whole run/);
    // The tail reads the run's output, in its pipeline: nothing else is left to run first.
    expect(reason('pnpm check 2>&1 | tail -20')).toMatch(/^Nothing ran: `pnpm check` is a whole run/);
    expect(reason('pnpm check 2>&1 | tail -20')).not.toContain('in a call of its own, as you wrote it');
    expect(reason('pnpm check')).toMatch(/^Nothing ran:/);
    expect(jobRunLine("echo 'a' && pnpm check")).toBe(`node "$DASHBOARD_COMMAND" job run -- 'echo '\\''a'\\'' && pnpm check'`);
    expect(reason('pnpm check')).toContain('end your turn');
    expect(reason('stdbuf -o L pnpm test')).toContain(`Register it with ${jobRunLine('pnpm test')},`);
    expect(reason('timeout -s KILL 60 pnpm test')).not.toContain('included');
  });

  it('hands back a run without a NODE_OPTIONS heap, and names the heap each job already has when it refuses another', () => {
    expect(reason('NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit')).toContain(`Register it with ${jobRunLine('npx tsc --noEmit')},`);
    expect(reason('NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit')).toMatch(/^Nothing ran: `npx tsc --noEmit` is a whole run, as a typecheck/);
    expect(reason('export NODE_OPTIONS=--max-old-space-size=8192 && pnpm check')).toMatch(/^Nothing ran:/);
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

  // From the friction log of 2026-12-07: the refusal leads with what tripped it.
  it.each([
    ['npx vitest run lib/transactions features/budgets features/recurring features/transactions/entry',
      'it names 4 folders, and more than 3 count as a whole run'],
    ['npx eslint src', '`src` is the project\'s root or a source root'],
    ['npx vitest run . lib/payees', '`.` is the project\'s root or a source root'],
    ['timeout 300 npx tsc --noEmit -p .', 'a typecheck reads the whole project'],
  ])('says why %s is a whole run', (command, why) => {
    expect(reason(command)).toContain(`is a whole run, as ${why}.`);
  });

  it('names the edit before the check in its first sentence, and hands back the check to queue', () => {
    const edit = "sed -i 's/old/new/' lib/payees/index.ts";
    const check = 'npx vitest run lib/payees lib/balance lib/monthly lib/periodic';
    const refused = reason(`${edit} && ${check} 2>&1 | tail -4`);
    expect(refused?.split('. ')[0]).toBe(`Nothing on this line ran, \`${edit}\` included: \`${check}\` is a whole run, as it names 4 folders, and more than 3 count as a whole run`);
    expect(refused).toContain(`Register it with ${jobRunLine(check)},`);
  });

  it('names a heredoc edit by its first line, never its body', () => {
    const refused = reason("python3 - <<'EOF'\nopen('a.ts', 'w').write('x')\nEOF\nnpx vitest run");
    expect(refused).toMatch(/^Nothing on this line ran, `python3 - <<'EOF'` included: `npx vitest run` is a whole run/);
    expect(refused).not.toContain("write('x')");
  });

  it('names an edit inside sh -c as not run, as it names one in a subshell', () => {
    expect(reason("bash -c 'sed -i s/a/b/ x.ts && pnpm test'")).toMatch(/^Nothing on this line ran, `sed -i s\/a\/b\/ x\.ts` included: `pnpm test` is a whole run/);
    expect(reason('(sed -i s/a/b/ x.ts && pnpm test)')).toMatch(/^Nothing on this line ran, `sed -i s\/a\/b\/ x\.ts` included: `pnpm test` is a whole run/);
    // A sh -c that holds no run is named as written.
    expect(reason("bash -c 'echo a; echo b' && pnpm test")).toMatch(/^Nothing on this line ran, `bash -c 'echo a; echo b'` included/);
  });

  it('cuts a long rest of the line, and names no loop keyword as the rest', () => {
    const edit = `echo ${'x'.repeat(200)}`;
    expect(reason(`${edit} && pnpm check`)).toContain(`\`${edit.slice(0, 160)}…\` included`);
    expect(reason('if true; then pnpm check; fi')).toMatch(/^Nothing ran: `pnpm check` is a whole run/);
  });

  it('hands back no loop as one run when that run would be a whole one', () => {
    expect(reason('for f in lib/a lib/b lib/c lib/d; do npx vitest run $f; done')).toContain('(`npx vitest run a.test.ts b.test.ts`)');
  });

  it('reads a literal variable set on the line as its value', () => {
    // Refused as a loop on 2026-12-07; the agent rewrote a 60-line heredoc to get past it.
    expect(reason('T=src/features/reviews/AllReviewsDialog.racecheck.test.tsx && python3 scripts/race.py && npx vitest run $T')).toBeUndefined();
    expect(reason('export T="src/a.test.ts" ; npx vitest run "${T}"')).toBeUndefined();
    // The assignment is not named as work that did not run: a call of its own would lose it.
    expect(reason('T=src && npx vitest run $T')).toMatch(/^Nothing ran: `npx vitest run src` is a whole run, as `src` is/);
    expect(reason("D='lib/a' && npx vitest run $D lib/b lib/c lib/d")).toContain(`Register it with ${jobRunLine('npx vitest run lib/a lib/b lib/c lib/d')},`);
  });

  it('reads a variable as far as the shell does: up to where it is set again, and in a child shell only when exported', () => {
    expect(reason('T=a.test.ts && T=src && npx vitest run $T')).toMatch(/^Nothing ran: `npx vitest run src` is a whole run/);
    expect(reason('T=src && T=a.test.ts && npx vitest run $T')).toBeUndefined();
    expect(reason("T=a.test.ts && bash -c 'npx vitest run $T'")).toContain('Name the files on the line');
    expect(reason("export T=a.test.ts && bash -c 'npx vitest run $T'")).toBeUndefined();
    expect(reason('T=a.test.ts && bash -c "npx vitest run $T"')).toBeUndefined();
  });

  it('hands back the loop that feeds the run, not the first loop on the line', () => {
    expect(reason('for x in one two; do echo $x; done; for f in c.test.ts; do npx vitest run $f; done')).toContain('they run here (`npx vitest run c.test.ts`)');
    expect(reason('for x in one two; do echo $x; done; npx vitest run $OTHER')).toContain('(`npx vitest run a.test.ts b.test.ts`)');
  });

  it.each(['T=$(git diff --name-only) && npx vitest run $T', 'npx vitest run $T; T=a.test.ts', 'T=a.test.ts npx vitest run $T',
    "cat > notes.txt <<EOF\nT=src/a.test.ts\nEOF\nnpx vitest run $T", "echo 'a; T=src/a.test.ts ;b' && npx vitest run $T"])(
    'still refuses a variable it cannot read as a literal: %s', (command) => {
      expect(reason(command)).toContain('Name the files on the line');
    });

  it('hands back a loop over literal files as one run, and its whole run to queue', () => {
    const refused = reason('for f in a.test.ts b.test.ts; do npx vitest run $f; done');
    expect(refused).toMatch(/^Nothing ran: xargs or a loop's variable hands `npx vitest run` files/);
    expect(refused).toContain('they run here (`npx vitest run a.test.ts b.test.ts`)');
    expect(refused).toContain(jobRunLine('npx vitest run'));
    expect(reason('for f in src/*.test.ts; do npx vitest run $f; done')).toContain('(`npx vitest run a.test.ts b.test.ts`)');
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
    'pnpm install --frozen-lockfile && vitest run src/a src/b src/c src/d',
    'T=$(git diff --name-only) && npx vitest run $T',
    'for f in a.test.ts b.test.ts; do npx vitest run $f; done',
    'sudo pnpm check',
  ])('is the guard\'s refusal of %s, word for word', (command) => {
    expect(jobRunRefusal(command, false)).toBe(heavyRunGuard('Bash', { command })?.hookSpecificOutput.permissionDecisionReason);
  });

  it.each(['T=lib/payees && npx vitest run $T lib/balance', 'sed -i s/a/b/ x.ts && npx vitest run src/a.test.ts'])(
    'sends %s, which the guard lets through, back to the agent\'s own call as a targeted run', (command) => {
      expect(heavyRunGuard('Bash', { command })).toBeUndefined();
      expect(jobRunRefusal(command, false)).toContain('are a targeted run');
    });

  // 14 review subagents of tech-news-channel sent its only check here and were told of targeted runs (2026-12-06).
  it.each(['python3 tech_news.py --check', 'make test'])('tells %s, a command of no kind it knows, to run in the agent\'s own call', (command) => {
    expect(heavyRunGuard('Bash', { command })).toBeUndefined();
    expect(jobRunRefusal(command, false)).toBe(`\`${command}\` is not a whole suite, build, typecheck or lint the job queue knows`
      + ' (such as `pnpm test`, `tsc`, `eslint .`, `cargo test`, `pytest`): run it in your own call.');
  });
});
