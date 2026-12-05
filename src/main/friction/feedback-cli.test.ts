import { describe, expect, it } from 'vitest';
import { parseFeedbackCommand } from './feedback-cli';

describe('feedback', () => {
  it('reads the text whole, at info unless a level is given anywhere', () => {
    expect(parseFeedbackCommand(['the', 'job', 'list', 'was', 'cut'])).toEqual({ ok: true, command: { verb: 'send', level: 'info', text: 'the job list was cut' } });
    expect(parseFeedbackCommand(['board ship hung', '--level', 'error'])).toEqual({ ok: true, command: { verb: 'send', level: 'error', text: 'board ship hung' } });
    expect(parseFeedbackCommand(['--level=warn', 'refused'])).toMatchObject({ command: { level: 'warn' } });
  });

  it('refuses a level it does not know and no text', () => {
    expect(parseFeedbackCommand(['--level', 'fatal', 'x'])).toEqual({ ok: false, message: '--level is one of info, warn, error' });
    expect(parseFeedbackCommand([])).toMatchObject({ ok: false, message: expect.stringContaining('feedback list') });
  });

  it('reads list with its filters, and refuses one it cannot', () => {
    expect(parseFeedbackCommand(['list', '--since', '2026-12-01', '--kind', 'heavy-run', '--project', 'dashboard'])).toEqual({
      ok: true, command: { verb: 'list', filter: { level: null, kind: 'heavy-run', project: 'dashboard', since: '2026-12-01' }, limit: 50, onlyNew: false },
    });
    expect(parseFeedbackCommand(['list', '--new'])).toMatchObject({ ok: true, command: { onlyNew: true } });
    expect(parseFeedbackCommand(['list', '--new=yes'])).toMatchObject({ ok: false });
    expect(parseFeedbackCommand(['list', '--since', 'last week'])).toMatchObject({ ok: false, message: expect.stringContaining('--since') });
    expect(parseFeedbackCommand(['list', '--kind', 'tantrum'])).toMatchObject({ ok: false });
    expect(parseFeedbackCommand(['list', 'extra'])).toMatchObject({ ok: false });
    expect(parseFeedbackCommand(['list', '--level', 'loud'])).toMatchObject({ ok: false, message: expect.stringContaining('--level') });
    expect(parseFeedbackCommand(['list', '--colour', 'red'])).toMatchObject({ ok: false });
    expect(parseFeedbackCommand(['list', '--limit', '200'])).toMatchObject({ ok: true, command: { limit: 200 } });
    expect(parseFeedbackCommand(['list', '--limit', '0'])).toMatchObject({ ok: false, message: expect.stringContaining('--limit') });
    expect(parseFeedbackCommand(['--colour', 'red', 'x'])).toMatchObject({ ok: false });
  });

  it('reads link and handled, entries and a card, and refuses what is missing', () => {
    expect(parseFeedbackCommand(['link', 'a1b2c3d4', '964a6154', '--project', 'dashboard'])).toEqual({
      ok: true, command: { verb: 'link', entries: ['a1b2c3d4'], card: '964a6154', project: 'dashboard' },
    });
    expect(parseFeedbackCommand(['link', 'a1b2c3d4', '964a6154'])).toMatchObject({ command: { project: null } });
    expect(parseFeedbackCommand(['link', 'a1b2c3d4'])).toMatchObject({ ok: false, message: expect.stringContaining('feedback link <entry>... <card id>') });
    expect(parseFeedbackCommand(['link', 'a', 'b', 'c'])).toMatchObject({ ok: true, command: { entries: ['a', 'b'], card: 'c' } });
    expect(parseFeedbackCommand(['link', 'a', 'b', '--level', 'warn'])).toMatchObject({ ok: false });
    expect(parseFeedbackCommand(['handled', 'a1b2c3d4', 'e5f6a7b8'])).toEqual({ ok: true, command: { verb: 'handled', entries: ['a1b2c3d4', 'e5f6a7b8'] } });
    expect(parseFeedbackCommand(['handled'])).toMatchObject({ ok: false });
    expect(parseFeedbackCommand(['handled', '--project', 'x'])).toMatchObject({ ok: false });
  });
});
