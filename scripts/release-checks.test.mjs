/* global URL */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { git as gitIn, useGitTestEnvironment } from '../src/main/board/create-task-git-fixture';
import { temporaryFolder } from '../src/main/testing/temporary-folder';
import {
  README_UNCHANGED,
  branchReadmeRefusal,
  branchRefusal,
  brokenJobs,
  changesFromLog,
  ciOutcome,
  lastReleaseArguments,
  makesLatest,
  nextAttempt,
  nextVersion,
  otherRunGoing,
  previousReleaseArguments,
  pullRequestReadmeRefusal,
  readmeRefusal,
  releaseCommitsOnTop,
  releasedTag,
  releaseTagsArguments,
  runOutcome,
  runnerlessLegs,
} from './release-checks.mjs';

useGitTestEnvironment();

// `gh run view <id> --attempt 1 --json status,conclusion,attempt,createdAt,jobs` of two releases whose
// macOS leg GitHub gave no runner. Their publish job failed because of it, as it did before
// workflow-decision-17; the runs below with publish passed are what it does now.
const realRun = (id) => JSON.parse(readFileSync(new URL(`./release-runs/${id}-attempt-1.json`, import.meta.url), 'utf8'));
const realRuns = [realRun(46709083954), realRun(47123729386)];
const published = (run) => ({
  ...run,
  jobs: run.jobs.map((job) => (job.name === 'publish' ? { ...job, conclusion: 'success' } : job)),
});

describe('branchRefusal', () => {
  it('lets a bump and a resume through on a clean main equal to origin/main', () => {
    expect(branchRefusal('bump', 'main', 'clean', 'same')).toBe('');
    expect(branchRefusal('resume', 'main', 'clean', 'same')).toBe('');
  });

  it('lets a resume through when origin/main is ahead by the release commit', () => {
    expect(branchRefusal('resume', 'main', 'clean', 'behind')).toBe('');
  });

  it('refuses a bump behind origin/main', () => {
    expect(branchRefusal('bump', 'main', 'clean', 'behind')).toBe('main is not origin/main. Pull or push until they match.');
  });

  it('refuses either with commits origin/main does not have', () => {
    expect(branchRefusal('bump', 'main', 'clean', 'other')).toBe('main is not origin/main. Pull or push until they match.');
    expect(branchRefusal('resume', 'main', 'clean', 'other')).toBe('main has commits origin/main does not. Push or drop them, then resume.');
  });

  it('refuses either on a dirty tree, even when origin/main is only ahead', () => {
    expect(branchRefusal('resume', 'main', 'dirty', 'behind')).toBe('main has uncommitted changes. Commit or remove them first.');
    expect(branchRefusal('bump', 'main', 'dirty', 'same')).toBe('main has uncommitted changes. Commit or remove them first.');
  });

  it('refuses either off main and the maintenance branches', () => {
    const refusal = 'check out main, or the maintenance branch to patch (2.x), first; a release builds one of those.';
    expect(branchRefusal('resume', 'feature', 'clean', 'same')).toBe(refusal);
    expect(branchRefusal('bump', '', 'clean', 'same')).toBe(refusal);
    expect(branchRefusal('bump', 'fix-2.x', 'clean', 'same')).toBe(refusal);
  });

  it('takes a maintenance branch by the same rules, against its own copy on origin', () => {
    expect(branchRefusal('bump', '2.x', 'clean', 'same')).toBe('');
    expect(branchRefusal('resume', '2.x', 'clean', 'behind')).toBe('');
    expect(branchRefusal('bump', '2.x', 'clean', 'behind')).toBe('2.x is not origin/2.x. Pull or push until they match.');
  });
});

describe('nextVersion', () => {
  const branches = ['main', '2.x'];
  const onMain = (current, bump) => nextVersion(current, 'main', bump, branches);

  it('walks the pre-releases of the next major up to it', () => {
    expect(onMain('2.86.0', 'alpha')).toBe('3.0.0-alpha.1');
    expect(onMain('3.0.0-alpha.1', 'alpha')).toBe('3.0.0-alpha.2');
    expect(onMain('3.0.0-alpha.9', 'alpha')).toBe('3.0.0-alpha.10');
    expect(onMain('3.0.0-alpha.10', 'beta')).toBe('3.0.0-beta.1');
    expect(onMain('3.0.0-beta.1', 'beta')).toBe('3.0.0-beta.2');
    expect(onMain('3.0.0-beta.2', 'major')).toBe('3.0.0');
  });

  it('refuses an alpha after a beta, and a minor or patch that would end the pre-releases', () => {
    expect(onMain('3.0.0-beta.1', 'alpha')).toBe('stop main is at 3.0.0-beta.1; an alpha would go back behind it.');
    for (const bump of ['minor', 'patch']) {
      expect(onMain('3.0.0-alpha.3', bump)).toBe('stop main is at 3.0.0-alpha.3: its next bump is alpha, beta or major, which releases 3.0.0.');
    }
  });

  it('refuses a 2.x minor or patch from main once 2.x is a branch, and cuts them there while none is', () => {
    expect(onMain('2.86.0', 'patch')).toBe("stop 2.x releases the 2 line now: cut a patch from there. main's next bump is alpha, beta or major.");
    expect(onMain('3.0.0', 'patch')).toBe('3.0.1');
    expect(onMain('3.0.1', 'minor')).toBe('3.1.0');
    expect(onMain('3.1.0', 'major')).toBe('4.0.0');
  });

  it('cuts only patches of its own line from a maintenance branch', () => {
    expect(nextVersion('2.86.0', '2.x', 'patch', branches)).toBe('2.86.1');
    expect(nextVersion('2.86.1', '2.x', 'minor', branches)).toBe('stop 2.x takes only fixes, so patch is its one bump.');
    expect(nextVersion('3.0.0-alpha.1', '2.x', 'patch', branches)).toBe('stop 2.x does not release 3.0.0-alpha.1.');
    expect(nextVersion('2.86.0', 'refs/tags/2.x', 'patch', branches)).toBe('stop refs/tags/2.x does not release 2.86.0.');
  });

  it('refuses a version or a bump it does not know', () => {
    expect(onMain('3.0.0-rc.1', 'major')).toBe('stop package.json says 3.0.0-rc.1, which is no version a release moves on from.');
    expect(onMain('3.0.0', 'huge')).toBe('stop huge is no bump: major, minor, patch, alpha or beta.');
  });
});

// main cuts v2.86.0, two alphas, a beta and 3.0.0 right after it; 2.x, cut from v2.86.0, two patches.
describe('the release tags of a repository', () => {
  let folder = '';
  const git = (...args) => gitIn(folder, ...args);
  const describeFrom = (name, args) => {
    git('checkout', '-q', '--detach', name);
    return git(...args);
  };
  const commit = (subject) => git('commit', '-q', '--allow-empty', '-m', subject);
  // Lightweight tags, as the workflow makes them.
  const release = (tag) => {
    commit(`Release ${tag}`);
    git('tag', tag);
  };

  beforeAll(() => {
    folder = temporaryFolder('release-tags-');
    git('init', '-q', '-b', 'main');
    release('v2.86.0');
    git('branch', '2.x');
    for (const tag of ['v3.0.0-alpha.1', 'v3.0.0-alpha.2', 'v3.0.0-beta.1']) {
      commit(`work for ${tag}`);
      release(tag);
    }
    release('v3.0.0');
    git('switch', '-q', '2.x');
    for (const tag of ['v2.86.1', 'v2.86.2']) {
      commit(`fix for ${tag}`);
      release(tag);
    }
    for (const branch of ['main', '2.x']) git('update-ref', `refs/remotes/origin/${branch}`, branch);
  });

  // Each from the commit its run checked out, so the release's own tag, one commit on, is there already
  // as it is for a re-run.
  it('start the notes from the release before, a stable one past the pre-releases and each line in its own', () => {
    expect(describeFrom('v3.0.0-alpha.1~1', previousReleaseArguments('alpha'))).toBe('v2.86.0');
    expect(describeFrom('v3.0.0-alpha.2~1', previousReleaseArguments('alpha'))).toBe('v3.0.0-alpha.1');
    expect(describeFrom('v3.0.0-beta.1~1', previousReleaseArguments('beta'))).toBe('v3.0.0-alpha.2');
    expect(describeFrom('v3.0.0~1', previousReleaseArguments('major'))).toBe('v2.86.0');
    expect(describeFrom('v2.86.2~1', previousReleaseArguments('patch'))).toBe('v2.86.1');
    expect(describeFrom('v3.0.0-alpha.2', previousReleaseArguments(''))).toBe('v2.86.0');
  });

  it('start the README check of a stable release from the last pre-release', () => {
    expect(describeFrom('v3.0.0~1', lastReleaseArguments)).toBe('v3.0.0-beta.1');
  });

  it('name the release a run made, not the one on the commit it ran on', () => {
    const made = (branch, ranOn) => releasedTag(git(...releaseTagsArguments(branch)), git('rev-parse', ranOn));
    expect(made('main', 'v3.0.0-beta.1')).toBe('v3.0.0');
    expect(made('main', 'v3.0.0-beta.1~1')).toBe('v3.0.0-beta.1');
    expect(made('2.x', 'v2.86.2~1')).toBe('v2.86.2');
    expect(made('main', 'v2.86.2~1')).toBe('');
    expect(made('main', 'v3.0.0')).toBe('');
  });
});

describe('releaseCommitsOnTop', () => {
  const release = { title: 'Release v3.0.0-beta.1', files: ['CHANGELOG.md', 'package.json'] };
  const work = { title: '#7 A key', files: ['src/shared/keys/actions.ts'] };

  it('counts the releases CI never ran on, up to the first other commit', () => {
    expect(releaseCommitsOnTop([work, release])).toBe(0);
    expect(releaseCommitsOnTop([release, work, release])).toBe(1);
    expect(releaseCommitsOnTop([release, release, work])).toBe(2);
    expect(releaseCommitsOnTop([release])).toBe(1);
  });

  it('leaves a commit CI does run on: other files, a merged pull request, or another subject', () => {
    expect(releaseCommitsOnTop([{ ...release, files: [...release.files, 'src/main/main.ts'] }])).toBe(0);
    expect(releaseCommitsOnTop([{ ...release, title: '#8 Release v3.0.0' }])).toBe(0);
    expect(releaseCommitsOnTop([{ title: 'Bump electron', files: ['package.json'] }])).toBe(0);
  });
});

describe('makesLatest', () => {
  it('leaves the latest release with 2.x until 3.0.0, and with 3.0.0 after it', () => {
    expect(makesLatest('v2.86.1', 'v2.86.0')).toBe(true);
    expect(makesLatest('v3.0.0-alpha.1', 'v2.86.1')).toBe(false);
    expect(makesLatest('v3.0.0', 'v2.86.1')).toBe(true);
    expect(makesLatest('v2.86.2', 'v3.0.0')).toBe(false);
  });

  it('compares numbers, keeps the latest on its own re-run, and takes an empty repository', () => {
    expect(makesLatest('v2.10.0', 'v2.9.9')).toBe(true);
    expect(makesLatest('v2.86.10', 'v2.86.9')).toBe(true);
    expect(makesLatest('v2.86.0', 'v2.86.0')).toBe(true);
    expect(makesLatest('v3.0.0', 'v3.0.1')).toBe(false);
    expect(makesLatest('v1.0.0', '')).toBe(true);
    expect(makesLatest('v2.42.0-rc.1', 'v2.41.0')).toBe(false);
  });
});

describe('runOutcome', () => {
  it('is pending until the run completes, whatever gh says the conclusion is so far', () => {
    expect(runOutcome({ status: 'in_progress', conclusion: '' })).toBe('pending');
    expect(runOutcome({ status: 'queued', conclusion: '' })).toBe('pending');
    expect(runOutcome({ status: 'waiting', conclusion: '' })).toBe('pending');
  });

  it('is green only for a completed success', () => {
    expect(runOutcome({ status: 'completed', conclusion: 'success' })).toBe('green');
  });

  it('names the conclusion of a completed run that is not green', () => {
    expect(runOutcome({ status: 'completed', conclusion: 'failure' })).toBe('failed failure');
    expect(runOutcome({ status: 'completed', conclusion: 'cancelled' })).toBe('failed cancelled');
  });
});

describe('ciOutcome', () => {
  const green = { status: 'completed', conclusion: 'success' };
  const failed = { status: 'completed', conclusion: 'failure' };
  const running = { status: 'in_progress', conclusion: '' };

  it('is none before CI has run on the commit', () => {
    expect(ciOutcome([])).toBe('none');
  });

  it('waits while any run is still going', () => {
    expect(ciOutcome([green, running])).toBe('pending');
  });

  it('stops on a failed run without waiting for the others', () => {
    expect(ciOutcome([running, failed])).toBe('failed failure');
  });

  it('is green only when every run succeeded, and names a failed one otherwise', () => {
    expect(ciOutcome([green, green])).toBe('green');
    expect(ciOutcome([green, failed])).toBe('failed failure');
  });
});

describe('otherRunGoing', () => {
  it('is true for another run queued or going, false for a finished one, and ignores the watched run', () => {
    expect(otherRunGoing([{ databaseId: 2, status: 'queued' }], 1)).toBe(true);
    expect(otherRunGoing([{ databaseId: 2, status: 'in_progress' }], 1)).toBe(true);
    expect(otherRunGoing([{ databaseId: 2, status: 'completed' }], 1)).toBe(false);
    expect(otherRunGoing([{ databaseId: 1, status: 'in_progress' }], 1)).toBe(false);
  });
});

describe('runnerlessLegs and brokenJobs', () => {
  it('name the macOS leg of the real runs as runnerless, and only their publish as broken', () => {
    for (const run of realRuns) {
      expect(runnerlessLegs(run)).toBe('build (macos)');
      expect(brokenJobs(run)).toBe('publish');
      expect(brokenJobs(published(run))).toBe('');
    }
  });

  it('count a leg that failed, or was cancelled, after a step ran as broken', () => {
    const steps = [{ name: 'Set up job' }];
    const broke = { name: 'build (windows)', conclusion: 'failure', steps };
    const cancelled = { name: 'build (linux)', conclusion: 'cancelled', steps };
    const going = { name: 'publish', conclusion: '', steps: [] };
    const jobs = [broke, cancelled, going, { name: 'build (macos)', conclusion: 'cancelled', steps: [] }];
    expect(brokenJobs({ jobs })).toBe('build (windows), build (linux)');
    expect(runnerlessLegs({ jobs })).toBe('build (macos)');
  });

  it('count a prepare or publish GitHub gave no runner as broken, not runnerless', () => {
    const jobs = [{ name: 'publish', conclusion: 'cancelled', steps: [] }];
    expect(brokenJobs({ jobs })).toBe('publish');
    expect(runnerlessLegs({ jobs })).toBe('');
  });
});

describe('nextAttempt', () => {
  const publishedRuns = realRuns.map(published);
  const [run] = publishedRuns;
  const hourLater = '2026-12-01T18:57:08Z';
  const next = (state, rerunOf = 0, now = hourLater) => nextAttempt(state, rerunOf, now, 10, 6);

  it('re-runs the leg a real run lost to no runner, once publish has passed', () => {
    for (const each of publishedRuns) expect(next(each, 0, each.createdAt)).toBe('rerun build (macos)');
  });

  it('waits while the run goes, and until GitHub starts the attempt after the one re-run', () => {
    expect(next({ ...run, status: 'in_progress' })).toBe('pending');
    expect(next(run, 1)).toBe('pending');
    expect(next({ ...run, attempt: 2 }, 1)).toBe('rerun build (macos)');
  });

  it('is done once the run is green', () => {
    expect(next({ ...run, conclusion: 'success', jobs: [] })).toBe('done');
  });

  it('stops on a failed job other than a runnerless build leg, the real runs\' failed publish included', () => {
    expect(next(realRuns[0])).toBe('stop publish failed or had no runner; re-run the failed jobs by hand');
  });

  it('stops at the attempt cap, then at the hours cap', () => {
    expect(next({ ...run, attempt: 10 }, 9)).toBe('stop build (macos) had no runner in 10 attempts');
    expect(next(run, 0, '2026-12-01T23:57:07Z')).toBe('rerun build (macos)');
    expect(next(run, 0, '2026-12-01T23:57:08Z')).toBe('stop build (macos) had no runner in 6 hours');
  });

  it('stops when nothing failed for want of a runner', () => {
    const jobs = run.jobs.filter((job) => job.name !== 'build (macos)');
    expect(next({ ...run, conclusion: 'cancelled', jobs })).toBe('stop the run ended cancelled with no leg left without a runner');
  });
});

// `git` with logArguments over v2.66.0..v2.67.0: the Friction log pull request added the Feedback
// tab, its key and the feedback command, and README.md was untouched.
const realRange = changesFromLog(readFileSync(new URL('./release-runs/v2.66.0..v2.67.0.log', import.meta.url), 'utf8'));
const friction = realRange.find((change) => change.title.startsWith('#530'));

describe('changesFromLog', () => {
  it('titles a merged pull request by its number and title, and any other commit by its subject', () => {
    expect(friction.title).toBe('#530 Friction log: the app records what agents run into, and agents can send feedback');
    expect(realRange[0]).toEqual({ title: 'Release v2.67.0', files: ['CHANGELOG.md', 'package.json'] });
  });

  it('titles a merge with no body by its subject', () => {
    expect(changesFromLog('\x1eMerge pull request #7 from o/b\x1f\x1f\nREADME.md\n')).toEqual([
      { title: '#7 Merge pull request #7 from o/b', files: ['README.md'] },
    ]);
  });

  it("lists a merge's files against main before it", () => {
    expect(friction.files).toContain('src/shared/manager/manager-sections.ts');
    expect(friction.files).not.toContain('');
  });
});

describe('readmeRefusal', () => {
  it('flags v2.66.0..v2.67.0, naming each user-facing pull request and what made it one', () => {
    const refusal = readmeRefusal(realRange, 'v2.66.0');
    expect(refusal.split('\n')[0]).toBe('README.md has not changed since v2.66.0, and these change what a person sees or runs:');
    expect(refusal).toContain(
      '  #530 Friction log: the app records what agents run into, and agents can send feedback (a key or action, a screen or manager tab, a command verb or MCP tool, the help dialog)\n',
    );
    expect(refusal).toContain('  #525 job run --wait: a workflow subagent waits on its job in its call (a command verb or MCP tool)\n');
    expect(refusal).not.toContain('#523');
    expect(refusal).not.toContain('  board: ');
    expect(refusal.endsWith('run again with --readme-ok if it needs nothing.')).toBe(true);
  });

  it('flags #530 through the help dialog alone, as a screen drawn only under src/renderer/ would be', () => {
    const shownOnly = { ...friction, files: friction.files.filter((file) => !file.startsWith('src/shared/') && !file.startsWith('src/main/')) };
    expect(readmeRefusal([shownOnly], 'v2.66.0')).toContain(`  ${friction.title} (the help dialog)\n`);
  });

  it('lets the same range through once one change in it touched README.md', () => {
    expect(readmeRefusal([...realRange, { title: '#1 Docs', files: ['README.md'] }], 'v2.66.0')).toBe('');
  });

  it('lets a range with nothing user-facing through', () => {
    const changes = [
      { title: '#2 Theme contrast', files: ['src/renderer/app/app.css', 'docs/settings/README.md'] },
      { title: 'board: update a card', files: ['.dashboard/board/cards/a.json'] },
    ];
    expect(readmeRefusal(changes, 'v1.0.0')).toBe('');
  });

  it('counts a setting, another actions file and the install, never a test file', () => {
    const refusal = readmeRefusal(
      [
        { title: '#3 Setting', files: ['src/shared/settings/settings.ts'] },
        { title: '#4 Browser key', files: ['src/shared/keys/browser-actions.ts'] },
        { title: '#5 Installer', files: ['forge.config.ts'] },
        { title: '#6 Test only', files: ['src/shared/settings/settings.test.ts', 'src/main/jobs/job-cli.test.ts'] },
      ],
      'v1.0.0',
    );
    expect(refusal).toContain('  #3 Setting (a setting)\n');
    expect(refusal).toContain('  #4 Browser key (a key or action)\n');
    expect(refusal).toContain('  #5 Installer (install or platform support)\n');
    expect(refusal).not.toContain('#6');
  });
});

describe('pullRequestReadmeRefusal', () => {
  it('flags #530 as a pull request, naming what made it user-facing and the label that lets it through', () => {
    const refusal = pullRequestReadmeRefusal(friction.files, ['bug']);
    expect(refusal).toContain('(a key or action, a screen or manager tab, a command verb or MCP tool, the help dialog)');
    expect(refusal).toContain('add the readme-ok label');
  });

  it('lets it through once it touches README.md, or when nothing in it is user-facing', () => {
    expect(pullRequestReadmeRefusal([...friction.files, 'README.md'], [])).toBe('');
    expect(pullRequestReadmeRefusal(['src/renderer/app/app.css', 'src/main/jobs/job-cli.test.ts'], [])).toBe('');
  });

  it('lets a user-facing pull request through under the readme-ok label', () => {
    expect(pullRequestReadmeRefusal(friction.files, ['bug', 'readme-ok'])).toBe('');
  });
});

describe('branchReadmeRefusal', () => {
  const key = 'src/shared/keys/actions.ts';
  const pullRequest = (labels = []) => () => ({ labels, base: 'explorer' });
  const never = () => { throw new Error('asked'); };

  it('asks nothing of GitHub when the stack changes nothing user-facing', () => {
    expect(branchReadmeRefusal(['README.md', 'src/main/jobs/job-cli.test.ts'], never, never)).toBe('');
  });

  it('refuses a branch adding a key when only its base branch changed README.md', () => {
    const refusal = branchReadmeRefusal(['README.md', key], pullRequest(), (base) => (base === 'explorer' ? [key] : []));
    expect(refusal).toContain(README_UNCHANGED);
  });

  it('passes a stacked branch for a key only its base branch added', () => {
    expect(branchReadmeRefusal([key, 'src/quick-open.ts'], pullRequest(), () => ['src/quick-open.ts'])).toBe('');
  });

  it('passes under the label, and drops an own file the stack no longer changes', () => {
    expect(branchReadmeRefusal([key], pullRequest(['readme-ok']), () => [key])).toBe('');
    expect(branchReadmeRefusal(['src/quick-open.ts', key], pullRequest(), () => ['src/renderer/keys/help.ts'])).toBe('');
  });

  it('judges the whole stack with no pull request found', () => {
    expect(branchReadmeRefusal([key], () => undefined, never)).toContain(README_UNCHANGED);
  });
});
