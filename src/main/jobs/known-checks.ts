import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { HEAVY_RUNS } from './job-cli';

// Whether a project has a check the job queue knows (workflow/heavy-runs.ts reads each kind), so its
// sessions are told the queue's rule, or none, so they are told their checks run in their own call
// (jobs-decision-14). tech-news-channel's only check is `python3 tech_news.py --check`, half a second:
// told that a whole check never runs in their own call, 14 review subagents sent it to job run, and
// each was refused (2026-12-06).

// The files of a project whose checks heavy-runs.ts reads: npm's scripts, tsc, vitest, eslint and the
// bundlers; cargo; go; Maven; Gradle; pytest; docker compose's build.
const MARKERS = [
  'package.json', 'Cargo.toml', 'go.mod', 'pom.xml', 'mvnw', 'build.gradle', 'build.gradle.kts', 'gradlew',
  'pytest.ini', 'conftest.py', 'docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml',
];

// A Python project's settings and requirements that name pytest when it is the project's runner.
const PYTEST_SETTINGS = ['pyproject.toml', 'setup.cfg', 'tox.ini', 'requirements.txt', 'requirements-dev.txt', 'Pipfile'];

function namesPytest(file: string): boolean {
  try {
    return readFileSync(file, 'utf8').includes('pytest');
  } catch {
    return false;
  }
}

const holdsCheck = (folder: string) => MARKERS.some((name) => existsSync(path.join(folder, name)))
  || PYTEST_SETTINGS.some((name) => namesPytest(path.join(folder, name)));

// The project's own folder or one of its folders one level down, as a monorepo keeps `web/package.json`.
// ponytail: a pytest run with no settings naming it, or a project two levels down, reads as no check;
// the guard still refuses a whole run there, naming job run.
export function knowsChecks(folder: string): boolean {
  if (holdsCheck(folder)) return true;
  try {
    return readdirSync(folder, { withFileTypes: true })
      .some((entry) => entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules' && holdsCheck(path.join(folder, entry.name)));
  } catch {
    return false;
  }
}

// What a session of a project with no check the queue knows is told in the queue's rule's place.
export const NO_KNOWN_CHECKS = 'This project has no test suite, build, typecheck or lint the app\'s job queue knows (no'
  + ' package.json, Cargo.toml, go.mod, Maven, Gradle, pytest setting or requirement, or compose file): run its checks in your own Bash call.'
  + ' A heavy command that ends (`codegraph index .`) still goes to `node "$DASHBOARD_COMMAND" job run -- \'<command>\'`,'
  + ' where auto mode judges the call.';

// The job queue's rule as a session of this project is told it, `known` worded for that session (the
// main's, a worker's, a subagent's), else NO_KNOWN_CHECKS: the one place the choice is made.
export const heavyRunsRule = (folder: string, known = HEAVY_RUNS) => (knowsChecks(folder) ? known : NO_KNOWN_CHECKS);
