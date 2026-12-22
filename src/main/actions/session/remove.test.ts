import { describe, expect, it, vi } from 'vitest';
import { bind } from '../action';
import { sessionRemove } from './remove';

function setUp(runningIn: string | null) {
  const ports = {
    labelOf: (id: string) => (id === 'abc' ? 'api-1' : undefined),
    runningIn: () => runningIn,
    remove: vi.fn((id: string) => (id === 'abc' ? null : 'That session is not in the drawer any more')),
  };
  return { ports, remove: bind(sessionRemove, ports) };
}

describe('session.remove', () => {
  it('takes a gone session into Memory', async () => {
    const { ports, remove } = setUp(null);
    await expect(remove.call({ id: 'abc' })).resolves.toEqual({ output: 'api-1 is in Memory now.' });
    expect(ports.remove).toHaveBeenCalledWith('abc');
    await expect(remove.call({ id: 'gone' })).resolves.toEqual({ refused: 'That session is not in the drawer any more' });
  });

  it('refuses a running one with where it runs, and leaves its row', async () => {
    const { ports, remove } = setUp('terminal 3');
    await expect(remove.call({ id: 'abc' })).resolves.toEqual({ refused: 'api-1 is still running in terminal 3' });
    expect(ports.remove).not.toHaveBeenCalled();
  });

  it('names a session with no row plainly, and refuses an id it cannot read', async () => {
    const { remove } = setUp('the Claude screen');
    await expect(remove.call({ id: 'gone' })).resolves.toEqual({ refused: 'That conversation is still running in the Claude screen' });
    await expect(remove.call({ id: '' })).resolves.toEqual({ refused: 'the session to remove was not one the app could read' });
  });
});
