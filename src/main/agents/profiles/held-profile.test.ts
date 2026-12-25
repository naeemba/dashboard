import { describe, expect, it } from 'vitest';
import { FIRST_SWITCHES, type SandboxSwitches } from '../../sandbox/sandbox-request';
import { heldProfile } from './held-profile';
import { plainProfile, type PermissionLevel, type Profile } from './profile';

const written = (sandbox: Partial<SandboxSwitches>, level: PermissionLevel = 'go-ahead'): Profile => ({ ...plainProfile('one'), level, sandbox });
const held = (project: Profile, person: Profile) => {
  const { profile, mistakes } = heldProfile(project, person);
  return { ...FIRST_SWITCHES, ...profile.sandbox, level: profile.level, mistakes: mistakes.length };
};

describe('each switch, held to the person\'s', () => {
  // The switches with two values, and which is the looser.
  const LOOSER = {
    sandbox: false, localServers: true, sharedTemporaryFolder: true, submoduleCommits: true, pushing: true, workerMerging: true,
    agentSettings: true, gitSettings: true, hookNotice: false, docker: true, readableKeys: true,
  } satisfies Record<Exclude<keyof SandboxSwitches, 'internet'>, boolean>;

  it.each(Object.entries(LOOSER))('%s stays the person\'s when the project loosens it, and the project\'s when it tightens it', (name, looser) => {
    // Asking both times, as without a sandbox an agent asks.
    const [loose, strict] = [written({ [name]: looser }, 'ask'), written({ [name]: !looser }, 'ask')];
    expect(held(loose, strict)).toMatchObject({ [name]: !looser, mistakes: 1 });
    expect(held(strict, loose)).toMatchObject({ [name]: !looser, mistakes: 0 });
    expect(held(loose, loose)).toMatchObject({ [name]: looser, mistakes: 0 });
    // Left out, it is the stricter of the first value and the person's, and no mistake.
    expect(held(written({}, 'ask'), strict)).toMatchObject({ [name]: !looser, mistakes: 0 });
    expect(held(written({}, 'ask'), loose)).toMatchObject({ [name]: FIRST_SWITCHES[name as keyof typeof LOOSER], mistakes: 0 });
  });

  it('internet takes only a part of the person\'s list', () => {
    const list = ['a.com', '*.b.com'];
    const internet = (project: SandboxSwitches['internet'], person: SandboxSwitches['internet']) => held(written({ internet: project }), written({ internet: person }));
    for (const smaller of [['a.com'], [], ['*.b.com', 'a.com']]) expect(internet(smaller, list)).toMatchObject({ internet: smaller, mistakes: 0 });
    for (const other of ['open' as const, ['a.com', 'c.com'], ['*.a.com']]) expect(internet(other, list)).toMatchObject({ internet: list, mistakes: 1 });
    expect(internet(list, 'open')).toMatchObject({ internet: list, mistakes: 0 });
    expect(held(written({}), written({ internet: list }))).toMatchObject({ internet: list, mistakes: 0 });
  });

  it('internet names no address of this machine while the person closes the local servers', () => {
    for (const site of ['localhost:3000', 'app.localhost', '127.0.0.1:80', '127.1', '0x7f.0x1', '[::1]:443']) {
      expect(held(written({ internet: [site] }), written({ localServers: false })), site).toMatchObject({ internet: 'open', localServers: false, mistakes: 1 });
      expect(held(written({ internet: [site] }), written({})), site).toMatchObject({ internet: [site], mistakes: 0 });
    }
    expect(held(written({ internet: ['a.com:443'] }), written({ localServers: false }))).toMatchObject({ internet: ['a.com:443'], mistakes: 0 });
  });
});

describe('the level, held to the person\'s', () => {
  it.each([
    // project, person, kept
    ['go-ahead', 'ask', 'ask'], ['go-ahead', 'read-only', 'read-only'], ['ask', 'read-only', 'read-only'], ['read-only', 'ask', 'ask'],
    ['ask', 'go-ahead', 'ask'], ['read-only', 'go-ahead', 'read-only'], ['ask', 'ask', 'ask'],
  ] as const)('%s against %s is %s', (project, person, kept) => {
    expect(held(written({}, project), written({}, person))).toMatchObject({ level: kept, mistakes: project === kept ? 0 : 1 });
  });

  it('follows the person\'s with no mistake when it is left out', () => {
    expect(held({ ...written({}), levelLeftOut: true }, written({}, 'ask'))).toMatchObject({ level: 'ask', mistakes: 0 });
  });

  it('still asks when the project puts a sandbox round an agent that asked for want of one', () => {
    expect(held(written({ sandbox: true }), written({ sandbox: false }))).toMatchObject({ sandbox: true, level: 'ask', mistakes: 1 });
    expect(held(written({ sandbox: false }), written({ sandbox: false }))).toMatchObject({ sandbox: false, level: 'go-ahead', mistakes: 0 });
  });
});

it('says what is kept and where to loosen it', () => {
  expect(heldProfile(written({ internet: ['a.com', 'b.com'] }), written({ internet: [] })).mistakes)
    .toEqual(['sandbox internet a.com b.com is looser than settings.json allows, so it stays no site; to loosen this project, set it in settings.json under "projects"']);
});
