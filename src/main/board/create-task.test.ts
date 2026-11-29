import { describe, expect, it } from 'vitest';
import { DEFAULT_PRIORITY, noSuchPriority } from '../../shared/board/board';
import { boardAddArguments, parseCreateTaskArguments } from './create-task';
import { TITLE_BEFORE_FLAGS } from './board-cli';

function options(argv: string[]) {
  const parsed = parseCreateTaskArguments(argv);
  if ('message' in parsed) throw new Error(parsed.message);
  return parsed.options;
}

describe('parseCreateTaskArguments', () => {
  it('reads title, notes and priority, the interface claude-pr-loop calls', () => {
    expect(options(['--title', ' Fix the thing ', '--notes', 'why', '--priority', 'high'])).toMatchObject({
      title: 'Fix the thing', notes: 'why', priority: 'high', remote: undefined, column: undefined,
    });
  });

  it('defaults to DEFAULT_PRIORITY, no notes and no remote', () => {
    expect(options(['--title', 'x'])).toMatchObject({ priority: DEFAULT_PRIORITY, notes: '', remote: undefined });
  });

  it('takes --remote for a board on a second remote', () => {
    expect(options(['--title', 'x', '--remote', 'gitlab']).remote).toBe('gitlab');
  });

  it('refuses an empty --remote rather than filing on origin', () => {
    expect(parseCreateTaskArguments(['--title', 'x', '--remote', ''])).toEqual({ message: '--remote needs a remote name' });
  });

  it('refuses no title, a priority it does not know and a flag it does not know', () => {
    expect(parseCreateTaskArguments(['--notes', 'x'])).toEqual({ message: 'a --title is required' });
    expect(parseCreateTaskArguments(['--title', '   '])).toEqual({ message: 'a --title is required' });
    expect(parseCreateTaskArguments(['--title', 'x', '--priority', 'later'])).toEqual({
      message: noSuchPriority('later'),
    });
    expect(parseCreateTaskArguments(['--title', 'x', '--nope'])).toHaveProperty('message');
    expect(parseCreateTaskArguments(['--title', ' -v is ignored'])).toEqual({ message: TITLE_BEFORE_FLAGS });
    expect(parseCreateTaskArguments(['--title=-v is ignored'])).toEqual({ message: TITLE_BEFORE_FLAGS });
  });
});

describe('boardAddArguments', () => {
  it('hands the board command its own add, column only when named', () => {
    expect(boardAddArguments(options(['--title', 't', '--notes', '', '--priority', 'low']))).toEqual(
      ['add', 't', '--notes', '', '--priority', 'low'],
    );
    expect(boardAddArguments(options(['--title', 't', '--column', 'Todo']))).toEqual(
      ['add', 't', '--notes', '', '--priority', 'medium', '--column', 'Todo'],
    );
  });
});
