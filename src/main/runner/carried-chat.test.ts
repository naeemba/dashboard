import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AgentRecord } from '../../shared/agents/agent-record';
import type { SessionLine } from '../../shared/agents/session-line';
import { temporaryFolder } from '../testing/temporary-folder';
import type { Launch } from './agent-launch';
import { carriedChat, carry, withCarried } from './carried-chat';

const text = (words: string) => [{ type: 'text' as const, text: words }];
const linesOf = (records: AgentRecord[], session = 'own'): SessionLine[] => records.map((record, index) => ({ order: index + 1, time: '2026-12-26T10:00:00.000Z', kind: 'event', session, record }));
const told = (lines: SessionLine[], earlier = '') => carriedChat({ agent: 'Claude', lines, own: 'own', earlier, file: '/kept/conversation.md' });

describe('what a chat on another agent is told of the one before', () => {
  it('has what the person asked, what changed, the plan and the last answer, and the rest in the file', () => {
    const { summary, conversation } = told([
      ...linesOf([
        { kind: 'message', id: '1', who: 'person', content: [...text('Fix the login'), { type: 'image', data: 'x'.repeat(50), mimeType: 'image/png' }] },
        { kind: 'message', id: '2', who: 'thinking', content: text('A secret thought') },
        { kind: 'tool-call', id: 'c', title: 'Read login.ts', files: [{ path: '/work/read.ts' }] },
        { kind: 'tool-call', id: 'd', title: 'Edit login.ts' },
        { kind: 'tool-call', id: 'd', status: 'completed', content: [{ type: 'file-change', files: [{ change: 'edit', path: '/work/login.ts' }] }, ...text('1 line changed')] },
        { kind: 'plan', id: 'p', entries: [{ text: 'Test it', status: 'pending', priority: 'high' }] },
        { kind: 'message', id: '3', who: 'agent', append: text('Fixed ') },
        { kind: 'message', id: '3', who: 'agent', append: text('the login.') },
      ]),
      ...linesOf([{ kind: 'message', id: '1', who: 'agent', content: text('From a subagent') }], 'child'),
    ]);
    expect(summary).toContain('with Claude in the same folder');
    expect(summary).toContain('/kept/conversation.md');
    expect(summary).toContain('- Fix the login[an image]');
    expect(summary).toContain('- /work/login.ts');
    expect(summary).not.toContain('read.ts');
    expect(summary).toContain('- Test it (pending)');
    expect(summary).toContain('Fixed the login.');
    expect(conversation).toContain('### Claude did: Edit login.ts\n\nChanged: /work/login.ts\n\n1 line changed');
    expect(conversation.indexOf('Fix the login')).toBeLessThan(conversation.indexOf('Edit login.ts'));
    for (const left of ['A secret thought', 'From a subagent', 'xxxx']) expect(summary + conversation).not.toContain(left);
  });

  it('has what a command printed, what a tool gave back, and links', () => {
    const { conversation } = told(linesOf([
      { kind: 'message', id: '1', who: 'person', content: [{ type: 'other', content: { type: 'resource_link', uri: 'file:///notes.md', name: 'notes' } }] },
      { kind: 'tool-call', id: 'c', title: 'pnpm test', content: [{ type: 'terminal', id: 't' }] },
      { kind: 'terminal', id: 't', output: '3 ' },
      { kind: 'terminal', id: 't', append: 'passed' },
      { kind: 'tool-call', id: 'd', title: 'Ask', output: { answer: 42 } },
      { kind: 'tool-call', id: 'd', status: 'completed' },
    ]));
    expect(conversation).toContain('[notes](file:///notes.md)');
    expect(conversation).toContain('pnpm test\n\n3 passed');
    expect(conversation).toContain('"answer": 42');
  });

  it('stays short for a long chat, with its beginning and its end', () => {
    const { summary, conversation } = told(linesOf(Array.from({ length: 200 }, (_, index): AgentRecord => (
      { kind: 'message', id: `${index}`, who: index % 2 === 0 ? 'person' : 'agent', content: text(`${index === 0 ? 'First' : index === 199 ? 'Last' : 'Middle'} ${'word '.repeat(2000)}`) }))));
    expect(summary.length).toBeLessThan(15_000);
    expect(summary).toContain('First');
    expect(summary).toContain('88 more, in the file');
    expect(summary).toContain('Last');
    expect(conversation.length).toBeGreaterThan(1_500_000);
  });

  it('says nothing under a heading for a chat with nothing of the kind', () => {
    expect(told([]).summary).not.toContain('##');
  });
});

describe('the files of it', () => {
  const launch = { sandbox: { role: 'main' } } as unknown as Launch;

  it('are the person\'s alone, and go with each start of the session and of no other', () => {
    const folder = temporaryFolder('carried-');
    carry(folder, 'new', { id: 'old', agent: 'Claude', agentSession: 'own', lines: linesOf([{ kind: 'message', id: '1', who: 'person', content: text('About tea') }]) });
    const { background, sandbox } = withCarried(launch, folder, 'new');
    const carried = sandbox.carried ?? '';
    expect(background).toContain('About tea');
    expect(background).toContain(path.join(carried, 'conversation.md'));
    if (process.platform !== 'win32') expect(statSync(path.join(carried, 'conversation.md')).mode & 0o777).toBe(0o600);
    expect(withCarried(launch, folder, 'old')).toBe(launch);
  });

  it('have the chats before the one before too', () => {
    const folder = temporaryFolder('carried-');
    const said = (words: string) => linesOf([{ kind: 'message', id: '1', who: 'person', content: text(words) }]);
    carry(folder, 'second', { id: 'first', agent: 'Claude', agentSession: 'own', lines: said('About tea') });
    carry(folder, 'third', { id: 'second', agent: 'OpenCode', agentSession: 'own', lines: said('About coffee') });
    const { background, sandbox } = withCarried(launch, folder, 'third');
    expect(background).toContain('went on from another itself');
    expect(readFileSync(path.join(sandbox.carried ?? '', 'conversation.md'), 'utf8')).toMatch(/with Claude[^]*About tea[^]*with OpenCode[^]*About coffee/);
  });
});
