import { describe, expect, it } from 'vitest';
import { PUSHING_OFF } from './door-protocol';
import { glabFiles, glabRun, type GlabPlace } from './glab-command';
import { hideInFlags } from './secret-fields';

const base = { host: 'git.work.test', owner: 'group/below', name: 'project' };
const fork = { ...base, owner: 'person' };
const place: GlabPlace = { base, own: [base, fork], leftOut: [], pushedTo: base, branch: 'work', mayWrite: true, mayMerge: 'none' };
const words = (line: string): string[] => line.split(' ');
const hidden = (program: string): string => `--jq=${hideInFlags([{ name: 'jq', value: program }]).flags[0].value}`;
const ran = (said: string[], more: Partial<GlabPlace> = {}, files: Record<string, string> = {}): unknown => {
  const answer = glabRun(said, files, { ...place, ...more });
  return 'refused' in answer ? answer.refused : answer.words;
};
const run = (line: string, more: Partial<GlabPlace> = {}, files: Record<string, string> = {}): unknown => ran(words(line), more, files);
const HERE = '--repo=https://git.work.test/group/below/project';
const FORK = '--repo=https://git.work.test/person/project';
const OWN = { ownBranch: 'work', state: 'opened' };
const PROJECT = 'projects/group%2Fbelow%2Fproject';

describe('a glab command of an agent', () => {
  it.each([
    ['mr create -t Title -d Text -b main --push=false --yes', ['mr', 'create', '--title=Title', '--description=Text', '--target-branch=main', '--push=false', '--yes', '--source-branch=work', '--head=group/below/project', HERE]],
    ['mr create -t T --description-file note.md -s other', ['mr', 'create', '--title=T', { before: '--description-file=', file: 'note.md' }, '--source-branch=other', '--head=group/below/project', HERE]],
    ['mr view', ['mr', 'view', HERE, '--', 'work']],
    ['mr view 7 --comments -F json --jq .title', ['mr', 'view', '--comments', '--output=json', hidden('.title'), HERE, '--', '7']],
    ['mr view https://git.work.test/person/project/-/merge_requests/7#note_12', ['mr', 'view', FORK, '--', '7']],
    ['mr list -P 100 --source-branch=work', ['mr', 'list', '--per-page=100', '--source-branch=work', HERE]],
    ['mr list -R somebody/else/below', ['mr', 'list', '--repo=https://git.work.test/somebody/else/below']],
    ['mr list -R git.work.test/person/project', ['mr', 'list', FORK]],
    ['mr diff 7 --raw -R git@git.work.test:person/project.git', ['mr', 'diff', '--raw', FORK, '--', '7']],
    ['mr note 7 -m hello', ['mr', 'note', '--message=hello', HERE, '--', '7']],
    ['mr note create 7 --file a.ts --line 3 -m hello', ['mr', 'note', 'create', '--file=a.ts', '--line=3', '--message=hello', HERE, '--', '7']],
    ['mr note list 7 -F json', ['mr', 'note', 'list', '--output=json', HERE, '--', '7']],
    ['mr note resolve abcdef12', ['mr', 'note', 'resolve', HERE, '--', OWN, 'abcdef12']],
    ['mr close', ['mr', 'close', HERE, '--', OWN]],
    ['mr approve work', ['mr', 'approve', HERE, '--', OWN]],
    ['mr close other', ['mr', 'close', HERE, '--', 'other']],
    ['mr note -m hello -R person/project', ['mr', 'note', '--message=hello', FORK, '--', OWN]],
    ['mr reopen', ['mr', 'reopen', HERE, '--', { ownBranch: 'work', state: 'closed' }]],
    ['mr note resolve 7 abcdef12', ['mr', 'note', 'resolve', HERE, '--', '7', 'abcdef12']],
    ['mr update 7 --ready -R person/project', ['mr', 'update', '--ready', FORK, '--', '7']],
    ['issue note 3 -m hello', ['issue', 'note', '--message=hello', HERE, '--', '3']],
    ['ci status --wait', ['ci', 'status', '--wait', '--branch=work', HERE]],
    ['ci status -p 9', ['ci', 'status', '--pipeline-id=9', HERE]],
    ['ci get --merge-request 7', ['ci', 'get', '--merge-request=7', HERE]],
    ['ci trace lint', ['ci', 'trace', '--branch=work', HERE, '--', 'lint']],
    ['repo view', ['repo', 'view', '--', 'https://git.work.test/group/below/project']],
    ['repo view somebody/else', ['repo', 'view', '--', 'https://git.work.test/somebody/else']],
    ['api projects/:fullpath/merge_requests/7/discussions --paginate', ['api', '--paginate', '--', `${PROJECT}/merge_requests/7/discussions`]],
    ['api --hostname git.work.test /projects/:id/repository/branches/:branch', ['api', '--', `${PROJECT}/repository/branches/work`]],
    ['api projects/:fullpath/repository/files/variables.tf/raw', ['api', '--', `${PROJECT}/repository/files/variables.tf/raw`]],
    ['api projects/12/repository/files/src%2Fvariables.css/raw', ['api', '--', 'projects/12/repository/files/src%2Fvariables.css/raw']],
    ['api projects/12/jobs/3/trace', ['api', '--', 'projects/12/jobs/3/trace']],
    ['api -X PUT projects/group%2Fbelow%2Fproject/merge_requests/7/discussions/ab12 -f resolved=true', ['api', '--method=PUT', '--raw-field=resolved=true', '--', `${PROJECT}/merge_requests/7/discussions/ab12`]],
    ['api projects/person%2Fproject/merge_requests/7/notes -F body=@note.md', ['api', { before: '--field=body=@', file: 'note.md' }, '--', 'projects/person%2Fproject/merge_requests/7/notes']],
    ['api graphql -F path=:fullpath -F of=:branch -f query={project{id}}', ['api', '--field=path=group/below/project', '--field=of=work', '--raw-field=query={project{id}}', '--', 'graphql']],
  ])('glab %s', (line, expected) => expect(run(line)).toEqual(expected));

  it.each([
    ['auth token', 'sign-in'], ['auth status --show-token', 'sign-in'], ['config get token', 'sign-in'], ['variable list', 'secrets'], ['alias set a !id', 'can run a program'],
    ['mr checkout 7', 'runs git'], ['repo clone a/b', 'runs git'], ['ci view', 'glab ci status'], ['mr delete 7', 'does not run this one'], ['mr note draft create -m x', 'glab mr note create'], ['mr', 'does not run this one'],
    ['mr view --web', 'opens a program'], ['mr create --fill', 'Give --title and --description'], ['mr create -t T --push', 'Push first'], ['mr create -t T -d -', 'opens an editor'],
    ['mr create -t T --template /home/me/.ssh/id_test', 'a file of the person'], ['mr create -t T --head somebody/else', 'named by the app'], ['mr create -t T --attach a', '--attach is not a flag'],
    ['mr view 7 --jq env.GITLAB_TOKEN', 'the sign-in can be one'], ['mr view 7 --jq $ENV', 'the sign-in can be one'],
    ['mr note 7 -R somebody/else -m x', 'no remote of this project'], ['mr note https://git.work.test/somebody/else/-/merge_requests/7 -m x', 'no remote of this project'],
    ['mr view https://git.work.test/../project/-/merge_requests/7', 'by its number'], ['mr view 7 https://git.work.test/a/b/-/merge_requests/7', 'by its number'],
    ['ci status https://git.work.test/person/project/-/pipelines/7', 'by its number'],
    // The sign-in would go there.
    ['mr list -R https://elsewhere.test/a/b', 'not on elsewhere.test'], ['mr view https://elsewhere.test/a/b/-/merge_requests/7', 'not on elsewhere.test'],
    ['repo view https://elsewhere.test/a/b', 'not on elsewhere.test'], ['api user --hostname elsewhere.test', 'not on elsewhere.test'], ['api https://elsewhere.test/x', 'not an address'],
    ['repo view a/b c/d', 'is not a repository'], ['mr list -R what', 'is not a repository'], ['mr note 7', 'give the text'],
    ['api a b', 'takes one path'], ['api projects/:fullpath/variables', 'secrets'], ['api groups/a/%76ariables?page=1', 'secrets'], ['api projects/%zz', 'secrets'],
    ['api -X PUT projects/:fullpath/merge_requests/7/merge', 'does not send PUT'], ['api -X DELETE projects/:fullpath/merge_requests/7', 'does not send DELETE'],
    ['api projects/:fullpath/merge_requests -f target_project_id=3', 'does not send POST'], ['api -X POST projects/:fullpath/issues/3/move', 'does not send POST'],
    ['api projects/:fullpath/merge_requests/7/../../variables -f key=x', 'cannot tell where it leads'], ['api projects/:fullpath/merge_requests/7/notes?body=x -X POST', 'does not send POST'],
    ['api ../graphql?query={x}', 'cannot tell where it leads'], ['api %2e%2E/graphql?query={x}', 'cannot tell where it leads'], ['api projects//issues', 'cannot tell where it leads'],
    ['api projects/12/merge_requests/7/notes -f body=x', 'whose project 12 is'], ['api projects/somebody%2Felse/merge_requests/7/notes -f body=x', 'no remote of this project'],
    ['api projects/%zz/issues -f title=x', 'no remote of this project'],
    ['api user -H X-HTTP-Method-Override:DELETE', 'the header X-HTTP-Method-Override'], ['api user -H Content-Type:text/plain', 'the header Content-Type'],
    ['api graphql -f query=mutation{createNote(input:{}){x}}', 'createNote'], ['api graphql -f query={project{ciVariables{nodes{value}}}}', 'secrets'], ['api graphql -f other=x', 'needs its query'], ['api graphql --input a', 'takes its query as'], ['api graphql -f query={a} -F _json=[{"query":"mutation{x}"}]', '_json is no name'],
    ['api graphql -X GET -f query={a} -f _json[][query]=mutation{x}', 'is no name'], ['api graphql -f query={project{pipelineSchedules{nodes{variables{nodes{value}}}}}}', 'secrets'], ['api graphql -f query={project{pipelineSchedules{nodes{variables,@include(if:true){nodes{value}}}}}}', 'secrets'],
    ['api projects/a%2Frepository/variables', 'secrets'], ['api projects/a%2Frepository%2Fb/variables', 'secrets'], ['api projects/12/repository/../variables', 'cannot tell where it leads'],
    ['api projects/:fullpath/variables.json', 'secrets'], ['api projects/:fullpath/variables#x', 'secrets'], ['api projects/:fullpath/pipeline_schedules/3', 'secrets'],
    ['api projects/:fullpath/issues --input a', 'has to be JSON'],
    ['api projects/12.txt', 'only as JSON'], ['api projects/12?x=1&%66ormat=txt', 'only as JSON'], ['api projects/12 -X GET -f format=txt', 'only as JSON'], ['api projects/12 -X GET -F [format]=txt', 'only as JSON'], ['api projects/12?x=%zz&%66ormat=txt', 'only as JSON'],
    ['api projects/12?+format=txt', 'only as JSON'], ['api projects/12?x=1;%20format=txt', 'only as JSON'], ['api projects/12?format=json&format=txt', 'only as JSON'], ['api projects/12%2etxt/', 'cannot tell where it leads'], ['api projects/12 -H Accept:text/plain', 'the header Accept'],
    ['api graphql -f query={a(x:"\n"){runnersToken\tb(y:"")}}', 'where a string in this query ends'],
    ['api graphql -f query={project{id\t#\r"""\nx:runnersToken\n#"""\n}}', 'where a comment in this query ends'],
    // The whole answer is the secret, and has no field to take out.
    ['api projects/:fullpath/terraform/state/production', 'secrets'], ['api projects/12/%74erraform/state/a/versions/3', 'secrets'], ['api packages/conan/v1/users/authenticate', 'secrets'],
    // GitLab redirects these to an address that whoever made the release chose.
    ['api projects/12/releases/v1/downloads/a.json', 'can lead to any address'], ['api projects/12/releases/a%2Fb/%64ownloads/x?y=1', 'can lead to any address'], ['api -X HEAD projects/:fullpath/releases/v1/downloads/x', 'can lead to any address'],
    ['api projects/12/releases/permalink/latest', 'releases?per_page=1'], ['api projects/12/releases/permalink%2Flatest', 'can lead to any address'],
    ['api projects/12/releases/permalink/latest/downloads/x', 'can lead to any address'], ['api projects/12/releases/permalink/latest/%2564ownloads/x', 'can lead to any address'], ['api projects/12/releases/permalink/latest%2Fdownloads/x', 'can lead to any address'], ['api projects/12/releases/permalink/latestdownloads/x', 'can lead to any address'],
    ['api graphql -f query={project{x:runnersToken}}', 'secrets'], ['api graphql -f query={group{externalAuditEventDestinations{nodes{headers{nodes{value}}}}}}', 'secrets'],
    ['api graphql -f query={node(id:"gid://gitlab/Ci::Variable/1"){...on@include(if:true){id}...{...on\tCiProjectVariable{value}}}}', 'secrets'], ['api graphql -f query={currentUser{workspaces{nodes{workspaceVariables{nodes{value}}}}}}', 'secrets'],
  ])('glab %s is refused', (line, why) => expect(run(line)).toContain(why));

  // A maintainer's own project has its runner token in it, wherever a project stands in an answer.
  it('has the secrets hidden in every answer in JSON', () => {
    const isHidden = (line: string): boolean | undefined => {
      const answer = glabRun(words(line), {}, place);
      return 'refused' in answer ? undefined : answer.hidesFields;
    };
    for (const line of [
      'api projects/:fullpath', 'api groups/a --include', 'api projects --paginate', 'api projects/12/issues -f title=x -X GET', 'api projects/:fullpath/issues -f title=x', 'api projects/:fullpath --output ndjson --jq .',
      'api projects/12/jobs/3', 'api projects/12?x=/repository/', 'api projects/12/merge_requests/7', 'api projects/12/releases/v1?x=/downloads/', 'api projects/12/releases?per_page=1', 'api projects/12/releases/permalink-1', 'api projects/a%2Freleases/issues/downloads', 'repo view -F json', 'issue list --output-format json',
    ]) expect(isHidden(line), line).toBe(true);
    // Text as it is: a file or a log can have `"token": "x"` in it, and what a jq program gets has the secrets hidden.
    for (const line of [
      'api projects/12/repository/files/a.json/raw', 'api projects/12/jobs/3/trace', 'api projects/12/jobs/3/artifacts/a.json', 'api projects/12/jobs/artifacts/main/raw/a.json?job=x', 'api snippets/3/raw', 'api projects/12/packages/generic/a/1/b.txt', 'mr diff 7',
      'api projects/12/merge_requests/7/raw_diffs', 'api projects/12/uploads/3',
      'mr view 7', 'api projects/:fullpath --jq .name', 'repo view -F json --jq .name', 'api graphql -f query={project{id}}',
    ]) expect(isHidden(line), line).toBe(false);
    expect(run('api projects/:fullpath --jq .runners_token')).toEqual(['api', hidden('.runners_token'), '--', PROJECT]);
    expect(run('api projects/12/repository/tree --jq .')).toEqual(['api', '--jq=.', '--', 'projects/12/repository/tree']);
    expect(run('api graphql -f query={project{id}} --jq .')).toContain('--jq=.');
  });

  // GitLab would run it, whoever may not merge or may not leave the project.
  it('refuses a text with a line that GitLab runs as a command, wherever it stands', () => {
    const why = 'a line that GitLab runs as a command';
    const url = 'projects/:fullpath/merge_requests/7/notes';
    for (const text of ['/merge', 'Fine.\n/merge', '  /Ship now', '/move other/project', '\r/mer\rge\r', '\f/merge']) {
      expect(ran(['mr', 'note', '7', '-m', text]), text).toContain(why);
      expect(ran(['mr', 'create', '-t', 'T', '--description-file', 'a'], {}, { a: text }), text).toContain(why);
      expect(ran(['api', url, '-f', `body=${text}`]), text).toContain(why);
      expect(ran(['api', url, '-F', 'body=@a'], {}, { a: text }), text).toContain(why);
      expect(ran(['api', url, '--input', 'a'], {}, { a: JSON.stringify({ body: text }) }), text).toContain(why);
    }
    expect(ran(['api', url, '--input', '-'], {}, { '-': String.raw`{"body":"Fine\u000a\u002fmerge"}` })).toContain(why);
    expect(ran(['api', url, '-F', 'body=["/merge"]'])).toContain(why);
    for (const text of ['Use `/merge` here', 'See /usr/bin and docs/merge', '/usr/bin/git fails', 'a/merge\n- /login works']) {
      expect(ran(['mr', 'note', '7', '-m', text]), text).toContain(`--message=${text}`);
      expect(ran(['api', url, '--input', 'a'], {}, { a: JSON.stringify({ body: text }) }), text).toContain('--');
    }
  });

  it('is quick with a text of empty lines, as it runs beside the other agents', () => {
    const start = performance.now();
    for (const end of ['\n', '\u2028']) {
      expect(ran(['mr', 'note', '7', '-m', end.repeat(100_000)])).toContain('note');
      expect(ran(['api', 'projects/:fullpath/issues', '-f', `title=[${end.repeat(100_000)}`])).toContain('api');
    }
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('says that a body is JSON, which an older glab does not', () => {
    const files = { a: '{"title":"x"}' };
    const input = { before: '--input=', file: 'a' };
    expect(run('api projects/:fullpath/issues --input a', {}, files)).toEqual(['api', input, '--header=Content-Type: application/json', '--', `${PROJECT}/issues`]);
    expect(ran(['api', 'projects/:fullpath/issues', '--input', 'a', '-H', 'content-type: application/json'], {}, files)).toEqual(['api', input, '--header=content-type: application/json', '--', `${PROJECT}/issues`]);
    for (const body of ['body=%2Fmerge', '"/merge"', 'null', '[]']) expect(run('api projects/:fullpath/issues --input a', {}, { a: body }), body).toContain('has to be JSON');
  });

  it('takes a comment from the input', () => {
    expect(run('mr note create 7', {}, { '-': 'from a file\n' })).toEqual(['mr', 'note', 'create', '--message=from a file\n', HERE, '--', '7']);
    expect(run('mr note 7', {}, { '-': '/merge' })).toContain('runs as a command');
    expect(glabFiles(words('mr note create 7'))).toEqual(['-']);
    expect(glabFiles(words('mr note create 7 -m x'))).toEqual([]);
    expect(glabFiles(words('mr update 7 --description-file note.md'))).toEqual(['note.md']);
    expect(glabFiles(words('api x --input - -F a=@one -f b=@two'))).toEqual(['-', 'one']);
    expect(glabFiles(words('auth login --stdin'))).toEqual([]);
  });

  it('names the fork a branch is pushed to', () => {
    expect(run('mr create -t T', { pushedTo: fork })).toContain('--head=person/project');
  });

  it('reads and changes nothing with pushing off', () => {
    const off = { mayWrite: false };
    expect(run('mr view 7', off)).toContain(HERE);
    for (const line of ['mr note 7 -m x', 'ci retry 7', 'api projects/:fullpath/issues -f title=x']) expect(run(line, off), line).toBe(PUSHING_OFF);
    expect(run('api graphql -f query=mutation{createNote(input:{}){x}}', off)).toContain('createNote');
  });

  it('takes a number for one, also on a branch with that name', () => {
    expect(run('mr close 12', { branch: '12' })).toEqual(['mr', 'close', HERE, '--', '12']);
    expect(run('mr close', { branch: '12' })).toEqual(['mr', 'close', HERE, '--', { ...OWN, ownBranch: '12' }]);
  });

  it('merges by the same rule as gh', () => {
    expect(run('mr merge 7 --squash --yes', { mayMerge: 'any' })).toEqual(['mr', 'merge', '--squash', '--yes', HERE, '--', '7']);
    expect(run('mr merge 7')).toContain('the sandbox switch workerMerging');
    expect(run('mr create -t T --auto-merge')).toContain('Use `glab mr merge`');
    const mayMerge = { ownBranch: 'work' };
    expect(run('mr merge --squash', { mayMerge })).toEqual(['mr', 'merge', '--squash', HERE, '--', OWN]);
    for (const branch of ['work', 'elsewhere', null]) expect(run('mr merge work', { mayMerge, branch }), String(branch)).toEqual(['mr', 'merge', HERE, '--', OWN]);
    for (const line of ['mr merge 7', 'mr merge other', 'mr merge -R person/project', 'mr merge https://git.work.test/group/below/project/-/merge_requests/7']) {
      expect(run(line, { mayMerge }), line).toContain('only the merge request of the branch it was started on, work.');
    }
    expect(run('api -X PUT projects/:fullpath/merge_requests/7/merge', { mayMerge })).toContain('does not send PUT');
  });

  it('says which variable leaves out a remote of the project', () => {
    const mirror = { ...base, host: 'gitlab.com' };
    const more = { base: mirror, own: [mirror], leftOut: [base] };
    for (const line of ['mr view 7 -R https://git.work.test/group/below/project', 'mr note 7 -m x -R git.work.test/group/below/project', 'api user --hostname git.work.test']) {
      expect(run(line, more), line).toContain('only on the host in GITLAB_HOST, here gitlab.com. To work on git.work.test,');
    }
  });

  it('asks for what it cannot find', () => {
    expect(run('mr view', { branch: null })).toContain('on no branch');
    expect(run('mr create -t T', { branch: null })).toContain('--source-branch');
    expect(run('ci status', { branch: null })).toContain('--branch');
    expect(run('api projects/:fullpath/repository/branches/:branch', { branch: null })).toContain(`${PROJECT}/repository/branches/:branch`);
    const none = { base: null, own: [], pushedTo: null };
    for (const line of ['mr list', 'mr list -R a/b', 'mr list -R https://gitlab.com/a/b', 'api user']) expect(run(line, none), line).toMatch(/no remote on GitLab|is not a repository/);
  });
});
