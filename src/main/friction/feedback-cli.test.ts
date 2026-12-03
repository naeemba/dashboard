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
      ok: true, command: { verb: 'list', filter: { level: null, kind: 'heavy-run', project: 'dashboard', since: '2026-12-01' }, limit: 50 },
    });
    expect(parseFeedbackCommand(['list', '--since', 'last week'])).toMatchObject({ ok: false, message: expect.stringContaining('--since') });
    expect(parseFeedbackCommand(['list', '--kind', 'tantrum'])).toMatchObject({ ok: false });
    expect(parseFeedbackCommand(['list', 'extra'])).toMatchObject({ ok: false });
    expect(parseFeedbackCommand(['list', '--level', 'loud'])).toMatchObject({ ok: false, message: expect.stringContaining('--level') });
    expect(parseFeedbackCommand(['list', '--colour', 'red'])).toMatchObject({ ok: false });
    expect(parseFeedbackCommand(['list', '--limit', '200'])).toMatchObject({ ok: true, command: { limit: 200 } });
    expect(parseFeedbackCommand(['list', '--limit', '0'])).toMatchObject({ ok: false, message: expect.stringContaining('--limit') });
    expect(parseFeedbackCommand(['--colour', 'red', 'x'])).toMatchObject({ ok: false });
  });
});
