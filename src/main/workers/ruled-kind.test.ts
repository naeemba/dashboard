import { expect, it } from 'vitest';
import { NO_CHOICE } from '../../shared/workers/worker-choice';
import { ruledKind } from './ruled-kind';

it('runs a worker as its start says, else on the agent the rules name, else on the default', () => {
  expect(ruledKind({ as: 'screen', choice: NO_CHOICE }, 'other')).toBe('screen');
  expect(ruledKind({ as: null, choice: NO_CHOICE }, 'other')).toBe('agent');
  expect(ruledKind({ as: null, choice: NO_CHOICE }, null)).toBeNull();
});

it('refuses a choice of Claude\'s for an agent that takes none, and says how to have it', () => {
  const choice = { ...NO_CHOICE, model: 'opus' };
  expect(ruledKind({ as: null, choice }, 'other')).toEqual({ refused: expect.stringMatching(/run on other here.*--screen/) as string });
  expect(ruledKind({ as: null, choice }, null)).toBeNull();
  expect(ruledKind({ as: 'screen', choice }, 'other')).toBe('screen');
});

it('starts nothing when what the rules say has a mistake, unless the start says what it runs', () => {
  const agent = { refused: 'there is no agent nobody' };
  expect(ruledKind({ as: null, choice: NO_CHOICE }, agent)).toEqual(agent);
  expect(ruledKind({ as: 'screen', choice: NO_CHOICE }, agent)).toBe('screen');
});
