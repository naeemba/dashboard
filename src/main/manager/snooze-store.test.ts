import { expect, it } from 'vitest';
import { LOCAL_SCREEN } from '../../shared/remote-host/screens';
import { channels } from '../app/channels';
import { testState } from '../testing/kept-state';
import { registerSnoozes } from './snooze-store';

it('answers undefined until the window has saved its snoozes, and those after a restart', async () => {
  const kept = testState().value('snoozes');
  const table = channels();
  registerSnoozes(table, kept);
  expect(await table.invoke(LOCAL_SCREEN, 'snoozes:read', [])).toBeUndefined();
  table.dispatch(LOCAL_SCREEN, 'snoozes:write', [{ 'card:/work/api': 5 }]);
  const next = channels();
  registerSnoozes(next, kept);
  expect(await next.invoke(LOCAL_SCREEN, 'snoozes:read', [])).toEqual({ 'card:/work/api': 5 });
});
