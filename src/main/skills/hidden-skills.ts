import { isGuideOn } from '../../shared/features/features';

// Every skill the app installs. Each is there for every session on the machine while its feature is on
// for any project (install-skills.ts), so a session in a project it is off for is started without it.
const APP_SKILLS = ['adopt-docs', 'create-task', 'dashboard-browser', 'dashboard-pages', 'start-task'] as const;
export type AppSkill = typeof APP_SKILLS[number];

export function hidingSkills<Held extends { skillOverrides?: Record<string, 'off'> }>(settings: Held, project: string): Held {
  const hidden = APP_SKILLS.filter((name) => !isGuideOn(name, project));
  if (hidden.length === 0) return settings;
  return { ...settings, skillOverrides: { ...settings.skillOverrides, ...Object.fromEntries(hidden.map((name) => [name, 'off'])) } };
}
