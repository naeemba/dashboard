import { describe, expect, it } from 'vitest';
import { ciOutcome, failedJobNames, mainRefusal, runOutcome, runnerlessLegs } from './release-checks.mjs';

describe('mainRefusal', () => {
  it('lets a bump and a resume through on a clean main equal to origin/main', () => {
    expect(mainRefusal('bump', 'main', 'clean', 'same')).toBe('');
    expect(mainRefusal('resume', 'main', 'clean', 'same')).toBe('');
  });

  it('lets a resume through when origin/main is ahead by the release commit', () => {
    expect(mainRefusal('resume', 'main', 'clean', 'behind')).toBe('');
  });

  it('refuses a bump behind origin/main', () => {
    expect(mainRefusal('bump', 'main', 'clean', 'behind')).toBe('main is not origin/main. Pull or push until they match.');
  });

  it('refuses either with commits origin/main does not have', () => {
    expect(mainRefusal('bump', 'main', 'clean', 'other')).toBe('main is not origin/main. Pull or push until they match.');
    expect(mainRefusal('resume', 'main', 'clean', 'other')).toBe('main has commits origin/main does not. Push or drop them, then resume.');
  });

  it('refuses either on a dirty tree, even when origin/main is only ahead', () => {
    expect(mainRefusal('resume', 'main', 'dirty', 'behind')).toBe('main has uncommitted changes. Commit or remove them first.');
    expect(mainRefusal('bump', 'main', 'dirty', 'same')).toBe('main has uncommitted changes. Commit or remove them first.');
  });

  it('refuses either off main', () => {
    expect(mainRefusal('resume', 'feature', 'clean', 'same')).toBe('check out main first; the release builds main.');
    expect(mainRefusal('bump', '', 'clean', 'same')).toBe('check out main first; the release builds main.');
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

describe('runnerlessLegs', () => {
  const steps = (count) => Array.from({ length: count }, () => ({}));
  const passed = { name: 'build (linux)', conclusion: 'success', steps: steps(16) };
  const runnerless = { name: 'build (macos)', conclusion: 'cancelled', steps: [] };
  const publish = { name: 'publish', conclusion: 'failure', steps: steps(5) };

  it('names a leg cancelled with no step run on the first attempt, the publish it failed aside', () => {
    expect(runnerlessLegs({ conclusion: 'failure', attempt: 1, jobs: [passed, runnerless, publish] })).toBe('build (macos)');
  });

  it('re-runs only once: a second attempt stops', () => {
    expect(runnerlessLegs({ conclusion: 'failure', attempt: 2, jobs: [passed, runnerless, publish] })).toBe('');
  });

  it('stops when a leg failed after it started, or was cancelled mid-way', () => {
    const broke = { name: 'build (windows)', conclusion: 'failure', steps: steps(9) };
    const cancelled = { name: 'build (macos)', conclusion: 'cancelled', steps: steps(3) };
    expect(runnerlessLegs({ conclusion: 'failure', attempt: 1, jobs: [runnerless, broke, publish] })).toBe('');
    expect(runnerlessLegs({ conclusion: 'failure', attempt: 1, jobs: [cancelled, publish] })).toBe('');
  });

  it('stops when the run was cancelled on purpose', () => {
    expect(runnerlessLegs({ conclusion: 'cancelled', attempt: 1, jobs: [passed, runnerless, publish] })).toBe('');
  });

  it('stops when only publish failed', () => {
    expect(runnerlessLegs({ conclusion: 'failure', attempt: 1, jobs: [passed, publish] })).toBe('');
  });
});

describe('failedJobNames', () => {
  it('names every failed job for the stop line, never a passed, skipped or unfinished one', () => {
    const passed = { name: 'build (linux)', conclusion: 'success' };
    const runnerless = { name: 'build (macos)', conclusion: 'cancelled' };
    const skipped = { name: 'notes', conclusion: 'skipped' };
    const going = { name: 'build (windows)', conclusion: '' };
    const publish = { name: 'publish', conclusion: 'failure' };
    expect(failedJobNames({ jobs: [passed, runnerless, skipped, going, publish] })).toBe('build (macos), publish');
  });
});
