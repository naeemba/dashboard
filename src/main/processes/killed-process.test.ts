import { describe, expect, it } from 'vitest';
import { killedIn, killedText } from './killed-process';

// Two scopes' kills as the kernel logs them, the task list between them left out.
const KERNEL = [
  'libuv-worker invoked oom-killer: gfp_mask=0xcc0(GFP_KERNEL), order=0, oom_score_adj=0',
  'oom-kill:constraint=CONSTRAINT_MEMCG,oom_memcg=/u/agents.slice/agent-a.scope,task_memcg=/u/agents.slice/agent-a.scope,task=MainThread,pid=11,uid=1000',
  'Memory cgroup out of memory: Killed process 11 (MainThread) total-vm:23327984kB, anon-rss:3600696kB, file-rss:83872kB, shmem-rss:0kB',
  'oom-kill:constraint=CONSTRAINT_MEMCG,oom_memcg=/u/agents.slice/agent-b.scope,task_memcg=/u/agents.slice/agent-b.scope,task=tsc,pid=22,uid=1000',
  'Memory cgroup out of memory: Killed process 22 (tsc) total-vm:2000kB, anon-rss:1048576kB, file-rss:0kB, shmem-rss:0kB',
].join('\n');

describe('killedIn', () => {
  it("is the processes killed in this scope only, by the kernel's own line", () => {
    expect(killedIn(KERNEL, 'agent-a.scope')).toEqual([{ pid: 11, name: 'MainThread', residentKb: 3600696 }]);
    expect(killedIn(KERNEL, 'agent-b.scope')).toEqual([{ pid: 22, name: 'tsc', residentKb: 1048576 }]);
    expect(killedIn(KERNEL, 'agent-c.scope')).toEqual([]);
  });
});

describe('killedText', () => {
  it('names each, says so when its command line was never seen, and cuts a long one', () => {
    const long = `node ${'x'.repeat(400)}`;
    expect(killedText([{ pid: 22, name: 'tsc', residentKb: 1048576 }], new Map([[22, long]])))
      .toBe(` It killed pid 22 (tsc, 1G): ${long.slice(0, 300)}….`);
    expect(killedText([{ pid: 22, name: 'tsc', residentKb: 1048576 }], undefined))
      .toBe(' It killed pid 22 (tsc, 1G): started and killed between two looks, so its command line was not seen.');
    expect(killedText([], new Map())).toBe('');
  });
});
