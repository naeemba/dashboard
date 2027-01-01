import { describe, expect, it } from 'vitest';
import { DASHBOARD_USAGE, routeDashboardCommand } from './dashboard-cli';

describe('routeDashboardCommand', () => {
  it('hands everything after the noun to that noun, untouched', () => {
    expect(routeDashboardCommand(['board', 'set', 'abc', '--pull-request', '12'], null))
      .toEqual({ kind: 'program', noun: 'board', commandArguments: ['set', 'abc', '--pull-request', '12'] });
    expect(routeDashboardCommand(['pane', 'run', '2:3', '--card', 'x', 'do it'], null))
      .toEqual({ kind: 'program', noun: 'pane', commandArguments: ['run', '2:3', '--card', 'x', 'do it'] });
  });

  it('hands pr to its own program, which needs no app', () => {
    expect(routeDashboardCommand(['pr', 'land', '12'], null)).toEqual({ kind: 'program', noun: 'pr', commandArguments: ['land', '12'] });
    expect(routeDashboardCommand(['pr', '--help'], null)).toMatchObject({ kind: 'help', text: expect.stringContaining('pr land <number|url|branch>') });
  });

  it('hands docs to its own program', () => {
    expect(routeDashboardCommand(['docs', 'next-id', 'board', 'rule'], null)).toEqual({ kind: 'program', noun: 'docs', commandArguments: ['next-id', 'board', 'rule'] });
    expect(routeDashboardCommand(['docs', '--help'], null)).toMatchObject({ kind: 'help', text: expect.stringContaining('docs next-id <feature> <decision|rule>') });
  });

  it('hands budget, with or without words, to its own program', () => {
    expect(routeDashboardCommand(['budget'], null)).toEqual({ kind: 'program', noun: 'budget', commandArguments: [] });
    expect(routeDashboardCommand(['budget', '--cap', '74'], null)).toEqual({ kind: 'program', noun: 'budget', commandArguments: ['--cap', '74'] });
    expect(routeDashboardCommand(['budget', '--help'], null)).toMatchObject({ kind: 'help', text: expect.stringContaining('budget --cap <n>') });
  });

  it('reads session as pane', () => {
    expect(routeDashboardCommand(['session', 'claim'], null)).toEqual({ kind: 'program', noun: 'pane', commandArguments: ['claim'] });
  });

  it('hands app to its own program', () => {
    expect(routeDashboardCommand(['app', 'restart'], null)).toEqual({ kind: 'program', noun: 'app', commandArguments: ['restart'] });
  });

  it('gives a noun with no verb to its program, which prints its own usage', () => {
    expect(routeDashboardCommand(['board'], null)).toEqual({ kind: 'program', noun: 'board', commandArguments: [] });
  });

  // No words opened the app and raised it over the user's work each time an agent ran it to learn it.
  it('answers no words with the usage, and leaves a leading flag to the app', () => {
    expect(routeDashboardCommand([], null)).toEqual({ kind: 'help', text: DASHBOARD_USAGE });
    expect(routeDashboardCommand(['--remote'], null)).toEqual({ kind: 'app', appArguments: ['--remote'] });
  });

  // Agents unpacked app.asar to read which build was installed.
  it('answers --version itself, never through the app', () => {
    expect(routeDashboardCommand(['--version'], null)).toEqual({ kind: 'version' });
    expect(routeDashboardCommand(['--version', 'x'], null)).toEqual({ kind: 'app', appArguments: ['--version', 'x'] });
  });

  it('answers --help with the whole usage and <noun> --help with that noun\'s, which names its verbs', () => {
    expect(routeDashboardCommand(['--help'], null)).toEqual({ kind: 'help', text: DASHBOARD_USAGE });
    expect(routeDashboardCommand(['-h'], null)).toEqual({ kind: 'help', text: DASHBOARD_USAGE });
    const pane = routeDashboardCommand(['pane', '--help'], null);
    expect(pane).toMatchObject({ kind: 'help', text: expect.stringContaining('pane claim [--project <name|aka>]') });
    expect(routeDashboardCommand(['board', 'help'], null)).toMatchObject({ kind: 'help', text: expect.stringContaining('board move <id> <column>') });
  });

  it('hands message --help to its own program, which reads the limit it names', () => {
    expect(routeDashboardCommand(['message', '--help'], null)).toEqual({ kind: 'program', noun: 'message', commandArguments: ['--help'] });
  });

  it('answers an unknown noun with its name and the usage', () => {
    expect(routeDashboardCommand(['cards'], null)).toEqual({ kind: 'refused', message: `no such noun: cards\n\n${DASHBOARD_USAGE}` });
  });

  it('does not take an Object.prototype name for a noun', () => {
    expect(routeDashboardCommand(['toString'], null).kind).toBe('refused');
  });
});
