import type { EverydayRead } from '../../shared/welcome/welcome';

// The settings row for the agent of a new chat, over the everyday profile (welcome-decision-4).

export function newChatValue(read: Omit<EverydayRead, 'ruled'> | null): string {
  const profile = read?.profile;
  if (!profile) return '';
  return `${read.agentName ?? profile.agent}, ${profile.model ?? 'its own model'}`;
}

// Said once it is saved. A rule for `main` is nearer than the one for every purpose, which is what is written.
export const newChatNote = (ruled: readonly string[]): string => (ruled.includes('main')
  ? 'Saved, but the rule for main in your settings.json names another profile, and New Agent goes by that one.' : 'Saved. The next chat starts with it, unless its project has a rule of its own.');
