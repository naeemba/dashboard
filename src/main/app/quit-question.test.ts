import { describe, expect, it } from 'vitest';
import { agentsAtWork, quitQuestion } from './quit-question';

const labels = (agentsRunning: number): string[] => quitQuestion({ shellsDie: false, editorDies: false, agentsRunning }).answers.map(({ label }) => label);

describe('the quit question', () => {
  it('asks as it always did with no agent at work', () => {
    expect(labels(0)).toEqual(['Cancel', 'Quit']);
  });

  it('offers to let agents at work finish, or to stop them', () => {
    expect(labels(2)).toEqual(['Cancel', 'Let 2 running finish', 'Stop everything']);
    expect(quitQuestion({ shellsDie: false, editorDies: false, agentsRunning: 1 }).detail).toContain('An agent is at work');
  });

  it('counts the agents that are held, and at work or waiting', () => {
    const sessions = [{ id: 'a', state: 'running' }, { id: 'b', state: 'needs-you' }, { id: 'c', state: 'idle' }, { id: 'gone', state: 'running' }] as const;
    expect(agentsAtWork(sessions, (id) => id !== 'gone')).toBe(2);
  });

  it('stays put on the answer Escape gives', () => {
    for (const agentsRunning of [0, 1]) expect(quitQuestion({ shellsDie: true, editorDies: true, agentsRunning }).answers[0].does).toBe('stay');
  });

  it('says what the quit takes with it', () => {
    expect(quitQuestion({ shellsDie: true, editorDies: false, agentsRunning: 0 }).detail).toContain('every shell in every open project is killed');
    expect(quitQuestion({ shellsDie: false, editorDies: true, agentsRunning: 0 }).detail).toContain('so does the editor');
  });
});
