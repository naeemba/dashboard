import { describe, expect, it } from 'vitest';
import { PUSHING_OFF } from './door-protocol';
import { mayMergeFor, type ForgePlace } from './forge-command';
import { ghFiles, ghRun } from './gh-command';
import { hideInFlags } from './secret-fields';

const base = { host: 'github.com', owner: 'owner', name: 'project' };
const place: ForgePlace = { base, own: [base, { ...base, owner: 'fork' }], leftOut: [], branch: 'work', mayWrite: true, mayMerge: 'none' };
const words = (line: string): string[] => line.split(' ');
const run = (line: string, more: Partial<ForgePlace> = {}, files: Record<string, string> = {}): unknown => {
  const answer = ghRun(words(line), files, { ...place, ...more });
  return 'refused' in answer ? answer.refused : answer.words;
};
const DIFF = '-H Accept:application/vnd.github.diff';
const HERE = '--repo=github.com/owner/project';

describe('a gh command of an agent', () => {
  it.each([
    ['pr view', ['pr', 'view', HERE, '--', 'work']],
    ['pr view 7 --json title,body -q .title', ['pr', 'view', '--json=title,body', '--jq=.title', HERE, '--', '7']],
    ['pr checks 7 --watch', ['pr', 'checks', '--watch', HERE, '--', '7']],
    ['pr create -t Title -bText --draft', ['pr', 'create', '--title=Title', '--body=Text', '--draft', '--head=work', HERE]],
    ['pr create --title=T --body= --head other -B main', ['pr', 'create', '--title=T', '--body=', '--head=other', '--base=main', HERE]],
    ['pr comment 7 -R fork/project -b hello', ['pr', 'comment', '--body=hello', '--repo=github.com/fork/project', '--', '7']],
    ['pr comment https://github.com/fork/project/pull/7 -b hello', ['pr', 'comment', '--body=hello', '--repo=github.com/fork/project', '--', '7']],
    ['pr diff 7 --name-only -R somebody/else', ['pr', 'diff', '--name-only', '--repo=github.com/somebody/else', '--', '7']],
    ['pr review 7 -ab fine', ['pr', 'review', '--approve', '--body=fine', HERE, '--', '7']],
    ['repo view --json name', ['repo', 'view', '--json=name', '--', 'owner/project']],
    ['search prs words --repo owner/project', ['search', 'prs', '--repo=owner/project', '--', 'words']],
    ['issue comment 3 -F note.md', ['issue', 'comment', { before: '--body-file=', file: 'note.md' }, HERE, '--', '3']],
    ['api repos/{owner}/{repo}/pulls/7/comments --paginate', ['api', '--paginate', '--', 'repos/owner/project/pulls/7/comments']],
    ['api repos/{owner}/{repo}/pulls/7/comments/1/replies -f body=ok -F more=@note.md', ['api', '--raw-field=body=ok', { before: '--field=more=@', file: 'note.md' }, '--', 'repos/owner/project/pulls/7/comments/1/replies']],
    ['api -X PATCH repos/fork/project/pulls/7 --input body.json', ['api', '--method=PATCH', { before: '--input=', file: 'body.json' }, '--', 'repos/fork/project/pulls/7']],
    ['api graphql -f query={viewer{login}}', ['api', '--raw-field=query={viewer{login}}', '--', 'graphql']],
  ])('gh %s', (line, expected) => expect(run(line)).toEqual(expected));

  it.each([
    ['auth token', 'sign-in'], ['auth status --show-token', 'sign-in'], ['config get oauth_token', 'sign-in'], ['secret list', 'sign-in'],
    ['extension exec x', 'runs a program'], ['alias set a !id', 'can run a program'], ['browse', 'opens a program'],
    ['pr checkout 7', 'runs git'], ['repo clone a/b', 'runs git'], ['repo delete', 'does not run this one'], ['toString constructor', 'does not run this one'],
    ['pr view --web', 'opens a program'], ['pr create -e', 'opens a program'], ['pr create --fill', 'Give --title and --body'], ['api user --verbose', 'signed in'],
    ['api user --hostname other', 'another forge'], ['pr view 7 --unknown', '--unknown is not a flag'], ['pr view 7 --R a/b', '--R is not a flag'], ['pr create --title', 'needs a value'], ['pr create -t', 'needs a value'],
    ['pr comment 7 -R somebody/else -b x', 'no remote of this project'], ['pr comment https://github.com/somebody/else/pull/7 -b x', 'no remote of this project'],
    ['pr comment https://elsewhere -b x', 'by its number'], ['pr comment https:/somebody/else/pull/7 -b x', 'by its number'], ['pr comment HTTPS:somebody -b x', 'by its number'],
    ['pr comment https://github.com/owner/project/pull/7/../../../../somebody/else/pull/7 -b x', 'by its number'],
    ['pr comment https://github.com/owner/project%2f..%2felse/pull/7 -b x', 'by its number'], ['pr comment https://github.com/../project/pull/7 -b x', 'by its number'], ['pr view -R what', 'is not a repository'],
    ['pr merge 7 --squash', 'the sandbox switch workerMerging'], ['pr merge', 'the sandbox switch workerMerging'],
    ['api -X PUT repos/{owner}/{repo}/pulls/7/merge', 'does not send PUT'], ['api repos/{owner}/{repo}/keys -f key=x', 'does not send POST'],
    ['api -X DELETE repos/owner/project', 'does not send DELETE'], ['api -X POST repos/owner/project/issues/../keys', 'does not send POST'],
    ['api repos/somebody/else/issues -f title=x', 'no remote of this project'], ['api https://elsewhere/x', 'not an address'], ['api a b', 'takes one path'],
    ['api user -H X-HTTP-Method-Override:DELETE', 'the header X-HTTP-Method-Override'],
    ['api graphql -f query={repository{x:tempCloneToken}}', 'tempCloneToken'], ['api repos/{owner}/{repo} --template {{.temp_clone_token}}', 'Use --jq'],
    ['api graphql -f query={viewer{id\t#\r"""\nx:tempCloneToken\n#"""\n}}', 'where a comment in this query ends'],
    ['api repos/{owner}/{repo} --cache 1h', 'keeps the answer on the disk'],
    ['api graphql -f query={enterprise(slug:"x"){ownerInfo{samlIdentityProvider{recoveryCodes}}}}', 'recoveryCodes'],
    ['api graphql -f other=x', 'needs its query'], ['api graphql -f query=mutation{deleteRef(input:{}){x}}', 'deleteRef'],
  ])('gh %s is refused', (line, why) => expect(run(line)).toContain(why));

  // A repository has a token to clone it with, also where it stands in a pull request.
  it('has the secrets hidden in every answer of the API, but not in a file or a log', () => {
    const isHidden = (line: string): boolean | undefined => {
      const answer = ghRun(words(line), {}, place);
      return 'refused' in answer ? undefined : answer.hidesFields;
    };
    for (const line of [
      'api repos/{owner}/{repo}', 'api user/repos --paginate --slurp', 'api repos/{owner}/{repo}/issues -f title=x', 'api repos/owner/project/contents/../../project', 'api repos/owner/project/contents/%2e%2e/%2e%2e/project', 'api repos/owner/project/contents/..?ref=x',
      'api repos/{owner}/{repo}/pulls/7', `api repos/{owner}/{repo}/pulls/7 ${DIFF} -H Accept:application/json`, `api repos/{owner}/{repo}/pulls/7 ${DIFF} -p x`, 'api repos/{owner}/{repo}/pulls/7 -H Accept:application/vnd.github.DIFF',
      `api repos/{owner}/{repo}/pulls ${DIFF}`, `api repos/{owner}/{repo}/commits/ab12/pulls ${DIFF}`, `api -X PATCH repos/{owner}/{repo}/pulls/7 ${DIFF}`, 'api repos/{owner}/{repo}/releases/assets/3', `api repos/{owner}/{repo}/compare/../pulls ${DIFF}`,
    ]) expect(isHidden(line), line).toBe(true);
    for (const line of [
      'api repos/{owner}/{repo} --jq .name', 'api repos/{owner}/{repo}/contents/a.json?ref=b/c', 'api repos/{owner}/{repo}/contents/.github/a.json', 'api repos/{owner}/{repo}/actions/jobs/3/logs', 'api graphql -f query={viewer{login}} --template {{.}}',
      `api repos/{owner}/{repo}/pulls/7 ${DIFF}`, `api repos/{owner}/{repo}/commits/ab12 ${DIFF}`, 'api repos/{owner}/{repo}/compare/main...fork:a/b?page=2 -H accept:application/vnd.github.v3.patch', 'api repos/{owner}/{repo}/releases/assets/3 -H Accept:application/octet-stream',
    ]) expect(isHidden(line), line).toBe(false);
    const [jq] = hideInFlags([{ name: 'jq', value: '.temp_clone_token' }]).flags;
    expect(run('api repos/{owner}/{repo} -q .temp_clone_token')).toEqual(['api', `--jq=${jq.value}`, '--', 'repos/owner/project']);
    expect(run('api graphql -f query={viewer{login}} -q .data')).toContain('--jq=.data');
  });

  it('reads and changes nothing with pushing off', () => {
    const off = { mayWrite: false };
    expect(run('pr view 7', off)).toContain(HERE);
    expect(run('pr comment 7 -b x', off)).toBe(PUSHING_OFF);
    expect(run('api repos/{owner}/{repo}/issues/3/comments -f body=x', off)).toBe(PUSHING_OFF);
  });

  it('merges for the project\'s main', () => {
    expect(run('pr merge 7 --squash', { mayMerge: 'any' })).toEqual(['pr', 'merge', '--squash', HERE, '--', '7']);
  });

  it('merges for a worker only the pull request of its own branch, with the switch on', () => {
    const mayMerge = { ownBranch: 'work' };
    for (const line of ['pr merge --squash', 'pr merge work --squash']) expect(run(line, { mayMerge })).toEqual(['pr', 'merge', '--squash', HERE, '--', 'work']);
    for (const line of ['pr merge 7', 'pr merge other', 'pr merge https://github.com/owner/project/pull/7', 'pr merge -R fork/project', 'pr merge work 7']) {
      expect(run(line, { mayMerge }), line).toContain('only the pull request of the branch it was started on, work.');
    }
    // It went to another branch, was started on none, or on one that reads as a number.
    expect(run('pr merge', { mayMerge, branch: 'other' })).toContain('was started on, work.');
    expect(run('pr merge', { mayMerge: { ownBranch: null } })).toContain('started on none');
    for (const name of ['7', '#7', '+7', '#-7']) expect(run('pr merge', { branch: name, mayMerge: { ownBranch: name } })).toContain('reads as a number');
    expect(run('pr merge', { mayMerge, mayWrite: false })).toBe(PUSHING_OFF);
    expect(run('api -X PUT repos/{owner}/{repo}/pulls/7/merge', { mayMerge })).toContain('does not send PUT');
    expect(run('api graphql -f query=mutation{mergePullRequest(input:{}){x}}', { mayMerge })).toContain('mergePullRequest');
  });

  it('may be a merge of anything for main, and for a worker with the switch on of the branch it started on', async () => {
    const start = () => Promise.resolve('work');
    for (const role of ['main', 'manager'] as const) expect(await mayMergeFor(role, false, start)).toBe('any');
    expect(await mayMergeFor('worker', false, start)).toBe('none');
    expect(await mayMergeFor('worker', true, start)).toEqual({ ownBranch: 'work' });
    expect(await mayMergeFor('worker', true, () => Promise.resolve(null))).toEqual({ ownBranch: null });
  });

  it('asks for what it cannot find', () => {
    expect(run('pr view', { branch: null })).toContain('on no branch');
    expect(run('pr create -t a -b b', { branch: null })).toContain('--head');
    expect(run('pr list', { base: null, own: [] })).toContain('no remote on GitHub');
    expect(run('pr comment 7 -b x', { base: null, own: [] })).toContain('no remote on GitHub');
    expect(run('pr view 7 -R a/b', { base: null, own: [] })).toContain('--repo=github.com/a/b');
  });

  it('looks for the query of a graphql call in its files', () => {
    const line = 'api graphql -F query=@change.graphql';
    expect(run(line, {}, { 'change.graphql': 'mutation { deleteRef }' })).toContain('deleteRef');
    expect(run(line, {}, { 'change.graphql': '{ viewer }' })).toContain('graphql');
    expect(run(line)).toContain('needs its query');
    expect(run('api graphql --input -', {}, { '-': '{"query":"mutation { deleteRef }"}' })).toContain('deleteRef');
    expect(run('api graphql --input -', {}, { '-': 'no json' })).toContain('needs its query');
  });

  it('names the files to read', () => {
    expect(ghFiles(words('pr create -t a -F note.md'))).toEqual(['note.md']);
    expect(ghFiles(words('api x --input - -F a=@one -f b=@two'))).toEqual(['-', 'one']);
    expect(ghFiles(words('auth login --with-token'))).toEqual([]);
    expect(ghFiles(words('pr create --unknown -F note.md'))).toEqual([]);
  });

  it('says which variable leaves out a remote of the project', () => {
    const more = { base: { ...base, host: 'ghe.corp' }, own: [{ ...base, host: 'ghe.corp' }], leftOut: [{ ...base, host: 'other.corp' }] };
    expect(run(`pr comment 7 -b x -R other.corp/${base.owner}/${base.name}`, more)).toContain('lets `gh` read there, but of the GitHub Enterprise servers it changes something only on the host in GH_HOST, here ghe.corp. To work on other.corp,');
  });
});
