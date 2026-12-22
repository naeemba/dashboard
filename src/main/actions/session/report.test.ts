import { describe, expect, it, vi } from 'vitest';
import { bind } from '../action';
import { sessionReport } from './report';

describe('session.report', () => {
  it("keeps a worker's last message, with its transcript when the hook named one", async () => {
    const ports = { reported: vi.fn() };
    const report = bind(sessionReport, ports);
    await report.call({ pane: '2:1', text: 'Outcome: done', transcript: '/t/abc.jsonl' });
    await report.call({ pane: '2:1', text: 'Outcome: done', transcript: '' });
    expect(ports.reported.mock.calls).toEqual([['2:1', 'Outcome: done', '/t/abc.jsonl'], ['2:1', 'Outcome: done', undefined]]);
    await expect(report.call({ pane: '', text: 'x' })).resolves.toEqual({ refused: 'the report to keep was not one the app could read' });
  });
});
