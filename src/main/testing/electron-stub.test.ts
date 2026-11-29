import { expect, it } from 'vitest';

// Fails when `electron` resolves to the real package again, which downloads at import (electron-stub.ts).
it('resolves electron to the stub in every test', async () => {
  expect(await import('electron')).toHaveProperty('isTestStub', true);
});
