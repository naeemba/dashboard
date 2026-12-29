import { expect, it } from 'vitest';
import { oncePerTick } from './once-per-tick';

const nextTick = () => new Promise((resolve) => { setImmediate(resolve); });

it('tells each name once for all that was asked in one tick, and again in the next', async () => {
  const told: string[] = [];
  const tell = oncePerTick((name) => { told.push(name); });
  for (const name of ['api', 'api', 'crm']) tell(name);
  expect(told).toEqual([]);
  await nextTick();
  expect(told).toEqual(['api', 'crm']);
  tell('api');
  await nextTick();
  expect(told).toEqual(['api', 'crm', 'api']);
});
