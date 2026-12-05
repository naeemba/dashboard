import { expect, it } from 'vitest';
import { paneHandovers } from '../panes/pane-handovers';
import { flight, ports, sweepWith } from './review-flow-fixture';

// Text main sends the card's pane while its review starts reached no session (the swap drops the
// screen before the new one starts), and was answered `typed`: the pane refuses it until the start.
it('refuses text for the card\'s pane from the swap to the review\'s start, and takes it again after', async () => {
  const handovers = paneHandovers();
  const { entry } = flight(12);
  const refusals: (string | null)[] = [];
  const { ports: made } = ports(entry, {
    replacing: handovers.begin,
    removeWorktree: async () => {
      refusals.push(handovers.refusal('0:3'));
      return { ok: true, message: '', dirty: [] };
    },
    startReview: async (started) => {
      refusals.push(handovers.refusal('0:3'));
      return { ok: true, entry: started, pane: '0:3' };
    },
  });
  await sweepWith(made).run();
  expect(refusals).toEqual([
    'nothing typed into 0:3: the review of "Ship it" is replacing its session; send it again to the pane the review\'s start notice names',
    'nothing typed into 0:3: the review of "Ship it" is replacing its session; send it again to the pane the review\'s start notice names',
  ]);
  expect(handovers.refusal('0:3')).toBeNull();
});

it('takes text again when the swap fails', async () => {
  const handovers = paneHandovers();
  const { entry } = flight(12);
  const { ports: made } = ports(entry, {
    replacing: handovers.begin,
    removeWorktree: async () => { throw new Error('index.lock'); },
  });
  await sweepWith(made).run();
  expect(handovers.refusal('0:3')).toBeNull();
});
