import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { describeInSandbox, write } from '../sandbox/sandbox-fixture';
import { agentShell, buildHelper, makeForgeWorld, script, type ForgeWorld } from './door-fixture';

useGitTestEnvironment();

let helper: string;
beforeAll(async () => { helper = await buildHelper(); }, 60_000);

// A `glab` that says what it was started with, and answers which merge requests a branch has: one of the
// project's own and one of a fork.
function makeGlabWorld(open = '[{"iid":8,"source_project_id":6,"target_project_id":5},{"iid":7,"source_project_id":5,"target_project_id":5}]'): ForgeWorld {
  const world = makeForgeWorld();
  script(path.join(world.programs, 'glab'), `case "$*" in
  'api -- projects/owner%2Fproject') echo '{"id":5}'; exit ;;
  'api -- groups/a' | 'api -- projects/5/repository/files/a.json/raw') echo '{"id":6,"runners_token":"GR13","name":"a"}'; exit ;;
  'api -- projects/owner%2Fproject/merge_requests?state=opened&per_page=100&source_branch=one' | 'api -- projects/source%2Fproject/merge_requests?state=opened&per_page=100&source_branch=one') echo '${open}'; exit ;;
  'api -- projects/owner%2Fproject/merge_requests?state=closed&per_page=100&source_branch=one') echo '[{"iid":4,"source_project_id":6,"target_project_id":5},{"iid":3,"source_project_id":5,"target_project_id":5}]'; exit ;;
esac
for word do echo "word $word"; done
echo "at $(pwd -P)"; echo "host $GITLAB_HOST"
env | sed 's/^/env /'
cat "$HOME/.config/glab-cli/config.yml" | sed 's/^/kept /'
for word do case $word in --description-file=*) sed 's/^/text /' "\${word#*=}" ;; esac; done
echo "input $(cat)."
echo "it went wrong" >&2
exit 3
`);
  write(path.join(world.home, '.config/glab-cli/config.yml'), 'the person\'s own\n');
  return world;
}

describeInSandbox('glab from the sandbox', () => {
  it('runs outside, away from the project, with its words, output and exit code', async () => {
    const world = makeGlabWorld();
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run('echo "a note" > note.md; glab mr create --title "Two words" --description-file note.md --target-branch main; echo "code $?"; cat ~/.config/glab-cli/config.yml');
    expect(output).toContain('word mr\nword create\nword --title=Two words\nword --description-file=');
    expect(output).toContain('word --target-branch=main\nword --source-branch=one\nword --head=owner/project\nword --repo=https://forge.test/owner/project\n');
    expect(output).toContain('text a note\n');
    expect(output).toContain('host forge.test\n');
    expect(output).not.toContain(`at ${world.worktree}`);
    expect(output).toContain('kept the person\'s own');
    expect(output).toContain('input .\n');
    expect(output).toContain('it went wrong\n');
    expect(output).toContain('code 3\n');
    // The agent's own look at the sign-in.
    expect(output).toMatch(/config\.yml.*No such file/);
  });

  it('hides a runner token in what the project answers, and not in a file of it', async () => {
    const { run } = await agentShell(makeGlabWorld(), helper, 'worker', { more: { environment: { CLICOLOR_FORCE: '1' } } });
    const { output } = await run('glab api groups/a; glab api projects/5/repository/files/a.json/raw; glab api groups/a --jq .runners_token');
    expect(output).toContain('{"id":6,"runners_token":"hidden from agents","name":"a"}\n{"id":6,"runners_token":"GR13","name":"a"}\n');
    // With colours it would be no JSON.
    expect(output).toContain('env NO_COLOR=1\n');
    expect(output).not.toContain('env CLICOLOR_FORCE');
    // The stand-in runs no jq. That the program does is up to it, so it is only given one that hides the field first.
    expect(output).toMatch(/word --jq=walk\(.*\| \(\.runners_token\n\)/s);
  });

  it('comments with what stands on its input', async () => {
    const { run } = await agentShell(makeGlabWorld(), helper, 'worker');
    expect((await run('echo "Looks good" | glab mr note create 7')).output).toContain('word --message=Looks good\n');
  });

  it('gets a sign-in kept in a variable, which the agent does not have', async () => {
    const { run } = await agentShell(makeGlabWorld(), helper, 'worker', { more: { environment: { GITLAB_TOKEN: 'the-token', OAUTH_TOKEN: 'another-token', GITLAB_HOST: 'elsewhere.test', GLAB_SEND_TELEMETRY: 'false' } } });
    const { output } = await run('glab mr view 7; env | grep -e the-token -e another-token | sed "s/^/in-agent-environment /"');
    expect(output).toContain('env GITLAB_TOKEN=the-token\n');
    expect(output).toContain('env GLAB_SEND_TELEMETRY=false\n');
    expect(output).toContain('host forge.test\n');
    expect(output).not.toContain('in-agent-environment');
  });

  it('keeps a sign-in from a remote the agent could have made, with the git settings open', async () => {
    const asked: { gitSettings: boolean; host: Record<string, string> }[] = [{ gitSettings: false, host: {} }, { gitSettings: true, host: {} }, { gitSettings: true, host: { GITLAB_HOST: 'https://forge.test/' } }];
    const [closed, open, named] = await Promise.all(asked.map(async ({ gitSettings, host }) => {
      const { run } = await agentShell(makeGlabWorld(), helper, 'worker', { switches: { gitSettings }, more: { environment: { GITLAB_TOKEN: 'the-token', ...host } } });
      return (await run('glab mr view 7')).output;
    }));
    expect(closed).toContain('GITLAB_TOKEN=the-token');
    expect(open).toContain('host forge.test');
    expect(open).not.toContain('the-token');
    expect(named).toContain('GITLAB_TOKEN=the-token');
  });

  it('refuses what would show the sign-in or run a program, a file closed to the agent, and a change with pushing off', async () => {
    const world = makeGlabWorld();
    const { run } = await agentShell(world, helper, 'worker');
    const { output } = await run(`glab auth token; glab mr view --web; glab mr update 7 --description-file ${world.home}/.ssh/id_test; glab mr note 7 -m /merge; echo "code $?"`);
    expect(output).toContain('glab: this shows or changes the person\'s sign-in, which stays hidden from agents.');
    expect(output).toContain('glab: --web opens a program on the person\'s screen.');
    expect(output).toMatch(/glab: .*id_test could not be read/);
    expect(output).toContain('glab: --message has a line that GitLab runs as a command');
    expect(output).not.toMatch(/^word/m);
    expect(output).not.toContain('the key');
    expect(output).toContain('code 1');
    const off = await agentShell(world, helper, 'worker', { switches: { pushing: false } });
    expect((await off.run('glab mr note 7 -m x')).output).toBe('glab: Pushing is switched off for this agent, so nothing left this machine.\n');
  });

  it('merges for main, and for a worker with the switch on the merge request of its own branch, not a fork\'s', async () => {
    const world = makeGlabWorld();
    const main = await agentShell(world, helper, 'main');
    expect((await main.run('glab mr merge 9 --squash')).output).toContain('word --squash\nword --repo=https://forge.test/owner/project\nword --\nword 9\n');
    const off = await agentShell(world, helper, 'worker');
    expect((await off.run('glab mr merge --squash')).output).toContain('glab: merging is switched off for workers, by the sandbox switch workerMerging');
    const on = await agentShell(world, helper, 'worker', { switches: { workerMerging: true } });
    expect((await on.run('glab mr merge --squash')).output).toContain('word --\nword 7\n');
    const { output } = await on.run('git symbolic-ref HEAD refs/heads/main; glab mr merge --squash');
    expect(output).toContain('the branch it was started on, one.');
    expect(output).not.toMatch(/^word/m);
  });

  it('changes the merge request of the agent\'s own branch, not a fork\'s', async () => {
    const { run } = await agentShell(makeGlabWorld(), helper, 'worker');
    const { output } = await run('glab mr close; glab mr reopen');
    expect(output).toContain('word close\nword --repo=https://forge.test/owner/project\nword --\nword 7\n');
    expect(output).toContain('word reopen\nword --repo=https://forge.test/owner/project\nword --\nword 3\n');
  });

  it('merges for a worker of a fork the merge request that comes from it', async () => {
    const world = makeGlabWorld('[{"iid":8,"source_project_id":9,"target_project_id":9},{"iid":7,"source_project_id":5,"target_project_id":9}]');
    git(world.project, 'remote', 'add', 'upstream', 'git@forge.test:source/project.git');
    const { run } = await agentShell(world, helper, 'worker', { switches: { workerMerging: true } });
    expect((await run('glab mr merge')).output).toContain('word --repo=https://forge.test/source/project\nword --\nword 7\n');
  });

  it('merges nothing for a worker whose branch has no merge request, or two', async () => {
    const [none, two] = await Promise.all(['[{"iid":8,"source_project_id":6,"target_project_id":5}]', '[{"iid":8,"source_project_id":5,"target_project_id":5},{"iid":7,"source_project_id":5,"target_project_id":5}]'].map(async (open) => {
      const { run } = await agentShell(makeGlabWorld(open), helper, 'worker', { switches: { workerMerging: true } });
      return (await run('glab mr merge')).output;
    }));
    expect(none).toBe('glab: the branch one has no open merge request.\n');
    expect(two).toBe('glab: the branch one has more than one open merge request: 8 and 7.\n');
  });

  it('leaves out a remote on GitHub, and says so when there is no other', async () => {
    const world = makeGlabWorld();
    git(world.project, 'remote', 'add', 'upstream', 'git@github.com:source/project.git');
    expect((await (await agentShell(world, helper, 'worker')).run('glab mr list')).output).toContain('word --repo=https://forge.test/owner/project\n');
    git(world.project, 'remote', 'remove', 'origin');
    expect((await (await agentShell(world, helper, 'worker')).run('glab mr list')).output).toContain('glab: the project has no remote on GitLab');
  });
});
