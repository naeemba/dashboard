import type { WelcomeRead } from '../../shared/welcome/welcome';

// The settings row for the agent of a new chat, over the everyday profile (welcome-decision-4).

export function newChatValue(read: Pick<WelcomeRead, 'agents' | 'profile'> | null): string {
  const profile = read?.profile;
  if (!profile) return '';
  const name = read?.agents.find(({ id }) => id === profile.agent)?.name ?? profile.agent;
  return `${name}, ${profile.model ?? 'its own model'}`;
}

// Said once it is saved. A rule for `main` is nearer than the one for every purpose, which is what is written.
export const newChatNote = (ruled: readonly string[]): string => (ruled.includes('main')
  ? 'Saved, but the rule for main in your settings.json names another profile, and New Agent goes by that one.' : 'Saved. The next chat starts with it.');
