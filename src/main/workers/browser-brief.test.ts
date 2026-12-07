import { describe, expect, it } from 'vitest';
import { briefWarned, otherBrowserWarning } from './browser-brief';
import { answered, parseSessionCommand, refused, type SessionCommand } from './session-cli';

function command(args: string[]): SessionCommand {
  const parsed = parseSessionCommand(args);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.command;
}

describe('otherBrowserWarning', () => {
  it('says a Playwright brief needs workers.extras on, since workers start without the plugin', () => {
    expect(otherBrowserWarning('check the signup page with Playwright')).toContain('only with workers.extras on');
    expect(otherBrowserWarning('In Claude in Chrome, use the Linux browser')).not.toContain('workers.extras');
  });

  it('names each other browser a brief names, in any spelling', () => {
    expect(otherBrowserWarning('In Claude in Chrome, use the Linux browser')).toContain('names Claude in Chrome;');
    expect(otherBrowserWarning('call mcp__claude-in-chrome__navigate, then playwright')).toContain('names Claude in Chrome and Playwright;');
  });

  it('says nothing of a brief that names neither', () => {
    expect(otherBrowserWarning('Search the job boards with the browser_ tools')).toBe('');
  });
});

// Every session command that hands a worker text is warned on it: a new one with a prompt is too.
describe('briefWarned', () => {
  const chrome = 'search LinkedIn in Claude in Chrome';
  it.each([
    ['run', ['run', '2:1', chrome]],
    ['start', ['start', chrome]],
    ['send', ['send', '2:1', chrome]],
  ])('warns on %s', (_kind, args) => {
    expect(briefWarned(command(args), answered('started')).output).toMatch(/^started\nwarning: the brief names Claude in Chrome/);
  });

  it('leaves a refusal, and a command with no brief, as they were', () => {
    expect(briefWarned(command(['run', '2:1', chrome]), refused('busy'))).toEqual(refused('busy'));
    expect(briefWarned(command(['list']), answered('2:1 idle'))).toEqual(answered('2:1 idle'));
  });
});
