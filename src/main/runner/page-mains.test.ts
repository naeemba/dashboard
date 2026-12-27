import { expect, it } from 'vitest';
import type { Refused } from '../../shared/app/bridge';
import { MANAGER_SLOT } from '../../shared/manager/manager';
import { pageMains } from './page-mains';

// The manager and a project, with a runner's main and a Claude screen that only say what they were told.
function wired(agent: string | Refused | null) {
  const rules = { agent };
  const projects = new Map<number, { path: string; missing: boolean }>([[MANAGER_SLOT, { path: '/home/me/.dashboard', missing: false }], [1, { path: '/work/api', missing: false }]]);
  const told: string[] = [];
  const live = new Set<string>();
  const begun = new Set<number>();
  const picked = new Set<number>();
  const asked: string[] = [];
  const mains = pageMains({
    project: (slot) => projects.get(slot), openSlots: () => [MANAGER_SLOT, 1, 2],
    mainAgent: (slot, folder) => { asked.push(`${slot} ${folder}`); return typeof rules.agent === 'string' ? { agent: rules.agent, model: null } : rules.agent; },
    panes: {
      has: (id) => live.has(id),
      openMain: (slot, folder, ruled, isNew = false) => { live.add(`${slot}:0`); told.push(`open ${slot} ${folder} on ${'refused' in ruled ? `nobody: ${ruled.refused}` : ruled.agent}${isNew ? ' anew' : ''}`); },
      stopKeptMain: (folder) => { told.push(`stop kept ${folder}`); },
      leaveMain: (slot, isOver = false) => { live.delete(`${slot}:0`); told.push(`leave ${slot}${isOver ? ' for good' : ''}`); },
      isMainUnused: (slot) => !begun.has(slot) && !picked.has(slot),
      isMainBegun: (slot) => begun.has(slot),
      startAgain: (id) => { told.push(`again ${id}`); return null; },
      goOnFrom: () => (begun.has(9) ? { refused: 'at work' } : { projectPath: '', directory: '', from: '' }),
    },
    chats: {
      open: (slot, adopt) => { told.push(`claude ${slot}${adopt === undefined ? '' : ` from ${adopt}`}`); return true; },
      stop: (slot) => { told.push(`claude stops ${slot}`); },
      forget: (slot) => { told.push(`claude forgets ${slot}`); },
      actionPorts: { start: async (slot: number) => `claude-${slot}`, working: () => false, change: async (slot: number, _folder: string, _from: unknown, next?: string) => { told.push(`claude ${slot} goes on in ${next ?? 'a new one'}`); }, conversation: (slot: number) => ({ live: begun.has(slot) ? 'c1' : undefined }) } as unknown as Parameters<typeof pageMains>[0]['chats']['actionPorts'],
    },
    deliver: ({ project, place }) => { told.push(`deliver ${project} ${place}`); },
  });
  return { mains, told, asked, begun, picked, rules, projects };
}

it('opens the Claude screen where the rules name no agent for the runner', async () => {
  const { mains, told, asked } = wired(null);
  expect(mains.open(1, 'left')).toBe(true);
  expect(mains.address(1)).toBeNull();
  expect(await mains.actionPorts.start(1)).toBe('claude-1');
  mains.close(1);
  expect(told).toEqual(['stop kept /work/api', 'claude 1 from left', 'claude stops 1']);
  expect(asked).toEqual(['1 /work/api']);
});

it('opens a project\'s main and the manager on the agent the rules name', async () => {
  const { mains, told, asked, projects } = wired('other');
  expect(mains.open(1)).toBe(false);
  expect(mains.open(MANAGER_SLOT)).toBe(false);
  expect(asked).toEqual(['1 /work/api', `${MANAGER_SLOT} /home/me/.dashboard`]);
  // What waits for it is what starts it.
  expect(await mains.actionPorts.start(1)).toBe('main-api');
  mains.close(1);
  projects.delete(1);
  // A report still finds it, for when the project opens again.
  expect(mains.address(1)).toEqual({ project: '/work/api', place: 0 });
  expect(mains.open(1)).toBe(false);
  expect(told).toEqual(['open 1 /work/api on other', `open ${MANAGER_SLOT} /home/me/.dashboard on other`, 'deliver /work/api 0', 'leave 1']);
});

it('has a main that nothing was said to go by a new choice at once, and no other', () => {
  const { mains, told, begun, rules } = wired(null);
  mains.open(MANAGER_SLOT);
  mains.open(1);
  begun.add(1);
  told.length = 0;
  mains.follow();
  expect(told).toEqual([]);
  rules.agent = 'other';
  mains.follow();
  expect(told.splice(0)).toEqual([`claude stops ${MANAGER_SLOT}`, `open ${MANAGER_SLOT} /home/me/.dashboard on other`]);
  // The same agent on another model.
  mains.follow();
  expect(told.splice(0)).toEqual([`again ${MANAGER_SLOT}:0`]);
  // The project's page opens on it too, and something is said there.
  mains.open(1);
  rules.agent = null;
  told.length = 0;
  mains.follow();
  expect(told).toEqual([`leave ${MANAGER_SLOT}`, 'stop kept /home/me/.dashboard', `claude ${MANAGER_SLOT}`]);
});

it('starts none for a project whose folder is gone', async () => {
  const { mains, told, rules, projects } = wired(null);
  projects.set(1, { path: '/work/api', missing: true });
  projects.delete(MANAGER_SLOT);
  rules.agent = 'other';
  mains.follow();
  expect(mains.open(1)).toBe(false);
  await mains.actionPorts.change(1, '/work/api', {} as Parameters<typeof mains.actionPorts.change>[2], undefined);
  expect(told).toEqual(['claude 1 goes on in a new one']);
});

it('starts a new conversation on whom the rules name by now', () => {
  const { mains, told, rules, begun } = wired('other');
  mains.open(1);
  told.length = 0;
  expect(mains.startAgain('1:0')).toBeNull();
  rules.agent = null;
  expect(mains.startAgain('1:4')).toBeNull();
  expect(told.splice(0)).toEqual(['again 1:0', 'again 1:4']);
  begun.add(9);
  expect(mains.startAgain('1:0')).toEqual({ refused: 'at work' });
  expect(told).toEqual([]);
  begun.delete(9);
  begun.add(1);
  expect(mains.startAgain('1:0')).toBeNull();
  expect(told).toEqual(['leave 1 for good', 'claude forgets 1', 'stop kept /work/api', 'claude 1']);
});

it('keeps the Claude conversation when an agent was picked in the pane and nothing was said to it', () => {
  const { mains, told, rules, picked } = wired({ refused: 'level must be one of' });
  mains.open(1);
  picked.add(1);
  rules.agent = null;
  told.length = 0;
  expect(mains.startAgain('1:0')).toBeNull();
  expect(told).toEqual(['leave 1 for good', 'stop kept /work/api', 'claude 1']);
});

it('starts a Claude screen\'s new conversation on whom the rules name by now, and no earlier one', async () => {
  const { mains, told, rules } = wired(null);
  mains.open(1);
  told.length = 0;
  const change = (next?: string) => mains.actionPorts.change(1, '/work/api', {} as Parameters<typeof mains.actionPorts.change>[2], next);
  await change();
  rules.agent = 'other';
  await change('earlier');
  expect(told.splice(0)).toEqual(['claude 1 goes on in a new one', 'claude 1 goes on in earlier']);
  await change();
  expect(told).toEqual(['claude stops 1', 'claude forgets 1', 'open 1 /work/api on other anew']);
});

it('opens no Claude screen when what the rules say has a mistake', async () => {
  const mistake = { refused: 'level must be one of' };
  const { mains, told, rules } = wired(mistake);
  expect(mains.open(1)).toBe(false);
  expect(told.splice(0)).toEqual(['open 1 /work/api on nobody: level must be one of']);
  // The conversation there stays in its pane, as no new one can start.
  expect(mains.startAgain('1:0')).toBe(mistake);
  expect(await mains.actionPorts.change(1, '/work/api', {} as Parameters<typeof mains.actionPorts.change>[2], undefined)).toBe(mistake);
  expect(mains.actionPorts.newConversationRefusal(1)).toBe(mistake);
  expect(told).toEqual([]);
  rules.agent = null;
  expect(mains.actionPorts.newConversationRefusal(1)).toBeNull();
  expect(mains.actionPorts.newConversationRefusal(7)).toBeNull();
  // The Claude screen goes on with the conversation it had before the mistake.
  expect(mains.startAgain('1:0')).toBeNull();
  expect(told.splice(0)).toEqual(['leave 1 for good', 'stop kept /work/api', 'claude 1']);
  rules.agent = mistake;
  mains.follow();
  expect(told.splice(0)).toEqual(['claude stops -1', 'open -1 /home/me/.dashboard on nobody: level must be one of', 'claude stops 1', 'open 1 /work/api on nobody: level must be one of'].map((line) => line.replace('-1', String(MANAGER_SLOT))));
});
