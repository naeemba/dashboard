import type { Address, MessageStore } from './message-store';

// Two sessions that answer each other for ever: each message costs the other a turn, and at night
// nobody sees it. Past this many between two sessions, both of them writing, with nothing in between
// that says the talk is getting somewhere, the next is refused and you are told (messages-decision-4).
export const EXCHANGE_LIMIT = 10;

export type ExchangePorts = {
  store: Pick<MessageStore, 'exchange' | 'uncountBetween' | 'uncountSession' | 'uncountProject'>;
  nameOf(at: Address): string;
  tellPerson(text: string): void;
};

export function exchanges({ store, nameOf, tellPerson }: ExchangePorts) {
  return {
    // Why the message is not sent, or null for one that may be.
    refusal(from: Address, to: Address): string | null {
      const { sent, senders } = store.exchange(from, to);
      if (sent < EXCHANGE_LIMIT || senders < 2) return null;
      tellPerson(`${nameOf(from)} and ${nameOf(to)} were stopped after ${sent} messages to each other: write to either one to let them go on`);
      return `not sent: you and ${nameOf(to)} have sent each other ${sent} messages with no word from the person and no finished task`
        + ' in between. The person has been told. Do not try again or by another way: go on with what you can do alone, or end your turn.';
    },
    // What ends an exchange, so the count starts again: you wrote to one of the two, a card of either
    // project is done, or a worker gave the other its report.
    personSpoke: store.uncountSession,
    cardDone: store.uncountProject,
    reported: store.uncountBetween,
  };
}
