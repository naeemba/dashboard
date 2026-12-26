import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, expect, it } from 'vitest';
import { git, useGitTestEnvironment } from '../board/create-task-git-fixture';
import { describeInSandbox, write } from '../sandbox/sandbox-fixture';
import { agentShell, buildHelper, makeForgeWorld, script, SSH_ADDRESS, type ForgeWorld } from './door-fixture';

useGitTestEnvironment();

let helper = '';
beforeAll(async () => { helper = await buildHelper(); }, 60_000);

const hashOf = (text: string): string => createHash('sha256').update(text).digest('hex');
const BIG = 'a big file\n';

// A stand-in for git-lfs, by its documented settings and its protocol for a transfer program. `hand` is what a push
// or a checkout does in the sandbox. `push` and `smudge` are what the app runs, and need the person's key as a server
// does. The server is a folder, by the address without what differs between ssh and http.
function addLfs(world: ForgeWorld): { server: (address: string) => string; calls: () => string[] } {
  const [servers, log] = ['lfs-servers', 'lfs.log'].map((name) => path.join(world.base, name));
  write(log, '');
  script(path.join(world.programs, 'git-lfs'), `
folder() { echo "${servers}/$(echo "$1" | tr -c 'a-zA-Z0-9.\\n' _)"; }
signed_in() { cat ${world.home}/.ssh/id_test >/dev/null 2>&1 || { echo "Authorization error: $1" >&2; exit 2; }; }
command=$1; shift
case $command in
  hand)
    operation=$1 remote=$2 hash=$3 size=$4 file=$5
    url=$(git config --get lfs.url || git config --file .lfsconfig --get lfs.url || git config --get "remote.$remote.url" || echo "$remote")
    case $url in *@*:*) url=\${url#*@}; url="https://\${url%%:*}/\${url#*:}" ;; esac
    agent=$(git config --get-urlmatch lfs.standalonetransferagent "$url") || { echo "goes by itself to $url"; exit; }
    { echo '{"event":"init","operation":"'$operation'","remote":"'$remote'","concurrent":true,"concurrenttransfers":8}'
      echo '{"event":"'$operation'","oid":"'$hash'","size":'$size',"path":"'$file'","action":null}'
      echo '{"event":"terminate"}'; } | sh -c "$(git config "lfs.customtransfer.$agent.path")" ;;
  push)
    [ "$1" = --object-id ] || exit 1
    url=$(git config --get lfs.url || git config --get "remote.$2.url")
    echo "push $url" >> ${log}
    signed_in "$url"
    mkdir -p "$(folder "$url")" && cp "$(git config lfs.storage)/objects/$(echo $3 | cut -c1-2)/$(echo $3 | cut -c3-4)/$3" "$(folder "$url")/$3" && echo 'Uploading LFS objects: 100%' ;;
  smudge)
    url=$(git config --get lfs.url || git config --get "remote.$(git config remote.lfsdefault).url")
    echo "smudge $url" >> ${log}
    signed_in "$url"
    echo 'Downloading <unknown file> (11 B)' >&2
    hash=$(sed -n 's/^oid sha256://p')
    cat "$(folder "$url")/$hash" 2>/dev/null || { printf 'Error downloading object: [404] Object does not exist\\n\\nErrors logged to /a/log\\n' >&2; exit 2; } ;;
esac
`);
  return { server: (address) => path.join(servers, address.replaceAll(/[^a-zA-Z0-9.]/g, '_')), calls: () => readFileSync(log, 'utf8').split('\n').filter(Boolean) };
}

const lfsWorld = (): { world: ForgeWorld } & ReturnType<typeof addLfs> => {
  const world = makeForgeWorld();
  return { world, ...addLfs(world) };
};
const up = (remote: string, text = BIG): string => `printf %s '${text}' > big && git lfs hand upload '${remote}' ${hashOf(text)} ${Buffer.byteLength(text)} "$PWD/big"`;
const down = (remote: string, hash = hashOf(BIG)): string => `git lfs hand download '${remote}' ${hash} ${BIG.length} ''`;

describeInSandbox('a file of Git LFS from the sandbox', () => {
  it('goes to the project\'s remote and comes back with the person\'s sign-in, which the agent has not', async () => {
    const { world, server, calls } = lfsWorld();
    const { run } = await agentShell(world, helper, 'main');
    const { output } = await run(`cat ~/.ssh/id_test; ${up('origin')}; ${down('origin')} | tee said; cat "$(sed -n 's/.*"path":"\\(.*\\)".*/\\1/p' said)"`);
    expect(output).toContain('No such file');
    expect(output).toContain(`{}\n{"event":"complete","oid":"${hashOf(BIG)}"}\n`);
    // Beside the files git-lfs keeps, where it can move it from.
    expect(output).toContain(`"path":"${path.join(world.project, '.git/lfs/tmp', hashOf(BIG))}`);
    expect(output.endsWith(BIG)).toBe(true);
    expect(readFileSync(path.join(server(SSH_ADDRESS), hashOf(BIG)), 'utf8')).toBe(BIG);
    expect(calls()).toEqual([`push ${SSH_ADDRESS}`, `smudge ${SSH_ADDRESS}`]);
  });

  it('is read from any repository on the project\'s server, and sent to none but the project\'s', async () => {
    const { world, server, calls } = lfsWorld();
    const other = 'git@forge.test:other/project.git';
    write(path.join(server(other), hashOf(BIG)), BIG);
    const { run } = await agentShell(world, helper, 'main');
    const { output } = await run(`${down(other)}; ${up(other)}; ${down('https://elsewhere.test/a/b.git')}`);
    expect(output).toContain('"path":');
    expect(output).toContain(`${other} is no remote or submodule in the project's git settings`);
    expect(output).toContain('goes by itself to https://elsewhere.test/a/b.git');
    expect(calls()).toEqual([`smudge ${other}`]);
  });

  it('says why one did not come, and leaves nothing of it', async () => {
    const { world } = lfsWorld();
    const { run } = await agentShell(world, helper, 'main');
    const { output } = await run(down('origin'));
    expect(output).toBe(`{}\n{"event":"complete","oid":"${hashOf(BIG)}","error":{"code":1,"message":"Error downloading object: [404] Object does not exist"}}\n`);
    expect(readdirSync(path.join(world.project, '.git/lfs/tmp'))).toEqual([]);
  });

  it('goes to the server the closed settings name, and to none that only .lfsconfig names', async () => {
    const { world, calls } = lfsWorld();
    const [named, committed] = ['https://files.test/project', 'https://forge.test/files'];
    write(path.join(world.project, '.lfsconfig'), `[lfs]\n\turl = ${committed}\n`);
    const before = await agentShell(world, helper, 'main');
    expect((await before.run(up('origin'))).output).toContain(`the Git LFS server ${committed} is not in the project's git settings`);
    expect(calls()).toEqual([]);
    git(world.project, 'config', 'lfs.url', named);
    const after = await agentShell(world, helper, 'main');
    expect((await after.run(up('origin'))).output).toContain('"event":"complete"');
    expect(calls()).toEqual([`push ${named}`]);
  });

  it('goes to the project\'s own repository that .lfsconfig names, over http and over ssh however either is written', async () => {
    const { world, calls } = lfsWorld();
    const address = 'https://forge.test/owner/project.git';
    write(path.join(world.project, '.lfsconfig'), `[lfs]\n\turl = ${address}/info/lfs\n`);
    git(world.project, 'config', 'remote.origin.url', address);
    const overHttp = await agentShell(world, helper, 'main');
    expect((await overHttp.run(up('origin'))).output).toContain('"event":"complete"');
    git(world.project, 'config', 'remote.origin.url', SSH_ADDRESS);
    const settings = path.join(world.home, '.gitconfig');
    const asWritten = readFileSync(settings, 'utf8');
    for (const insteadOf of [null, 'git@forge.test:', 'ssh://git@forge.test/']) {
      write(settings, asWritten);
      if (insteadOf !== null) git(world.project, 'config', '--file', settings, `url.${insteadOf}.insteadOf`, 'https://forge.test/');
      const overSsh = await agentShell(world, helper, 'main');
      expect((await overSsh.run(`${up('origin')}; ${down('origin')}`)).output).toContain('"path":');
    }
    const overSshCalls = [`push ${SSH_ADDRESS}`, `smudge ${SSH_ADDRESS}`];
    expect(calls()).toEqual([`push ${address}`, ...overSshCalls, ...overSshCalls, ...overSshCalls]);
  });

  it('goes to the project\'s own repository that .lfsconfig names, under the written name of its server and under the one of ssh', async () => {
    const { world, calls } = lfsWorld();
    script(path.join(world.programs, 'ssh'), '[ "$1" = -G ] && case $2 in forge.test-work) echo "hostname forge.test" ;; forge.test) echo "hostname 10.0.0.5" ;; esac\n');
    write(path.join(world.project, '.lfsconfig'), '[lfs]\n\turl = https://forge.test/owner/project.git/info/lfs\n');
    const alias = 'git@forge.test-work:owner/project.git';
    for (const address of [alias, SSH_ADDRESS]) {
      git(world.project, 'config', 'remote.origin.url', address);
      const { run } = await agentShell(world, helper, 'main');
      expect((await run(up('origin'))).output).toContain('"event":"complete"');
    }
    expect(calls()).toEqual([`push ${alias}`, `push ${SSH_ADDRESS}`]);
  });

  it('goes to the push address of the repository that .lfsconfig names, and comes from the other', async () => {
    const { world, calls } = lfsWorld();
    const address = 'https://forge.test/owner/project.git';
    write(path.join(world.project, '.lfsconfig'), `[lfs]\n\turl = ${address}/info/lfs\n`);
    git(world.project, 'config', 'remote.origin.url', address);
    git(world.project, 'config', 'remote.origin.pushurl', SSH_ADDRESS);
    const { run } = await agentShell(world, helper, 'main');
    await run(`${up('origin')}; ${down('origin')}`);
    expect(calls()).toEqual([`push ${SSH_ADDRESS}`, `smudge ${address}`]);
  });

  it('says why a file was refused that is larger than what a connection holds', async () => {
    const { world } = lfsWorld();
    write(path.join(world.project, '.lfsconfig'), '[lfs]\n\turl = https://forge.test/files\n');
    const { run } = await agentShell(world, helper, 'main');
    const size = 8 * 1024 * 1024;
    expect((await run(`head -c ${size} /dev/zero > big; git lfs hand upload origin ${hashOf('\0'.repeat(size))} ${size} "$PWD/big"`)).output).toContain('is not in the project\'s git settings');
  });

  it('is not sent with pushing off, and not when it is another file than its hash says', async () => {
    const { world, calls } = lfsWorld();
    const off = await agentShell(world, helper, 'main', { switches: { pushing: false } });
    expect((await off.run(`${up(SSH_ADDRESS)}; ${down('origin')}`)).output).toContain('Pushing is switched off for this agent');
    const { run } = await agentShell(world, helper, 'main');
    const { output } = await run(`echo other > big; git lfs hand upload origin ${hashOf(BIG)} 6 "$PWD/big"; git lfs hand upload origin ${hashOf(BIG)} 2 "$PWD/big"`);
    expect(output.split(`what came is not the file ${hashOf(BIG)}`)).toHaveLength(3);
    expect(calls().filter((call) => call.startsWith('push'))).toEqual([]);
  });

  it('goes without the sign-in when the settings could not be read at the start, and the person is told', async () => {
    const { world } = lfsWorld();
    expect((await agentShell(world, helper, 'main')).door.notes).toEqual([]);
    git(world.project, 'config', 'include.path', 'damaged');
    write(path.join(world.project, '.git/damaged'), '[never closed');
    expect((await agentShell(world, helper, 'main')).door).toMatchObject({ settings: [], notes: [expect.stringContaining('files of Git LFS go without your sign-in')] });
  });

  it('is left to the program the person has git-lfs use', async () => {
    const { world } = lfsWorld();
    script(path.join(world.programs, 'own-transfer'), 'echo "their own"\n');
    git(world.project, 'config', 'lfs.standalonetransferagent', 'own');
    git(world.project, 'config', 'lfs.customtransfer.own.path', path.join(world.programs, 'own-transfer'));
    const { door, run } = await agentShell(world, helper, 'main');
    expect(door.settings).toEqual([]);
    expect((await run(up('origin'))).output).toBe('their own\n');
  });

  it('goes from a worker\'s worktree too', async () => {
    const { world, server } = lfsWorld();
    // As git-lfs makes it at the first file of a project.
    write(path.join(world.project, '.git/lfs/tmp/.keep'), '');
    const { run } = await agentShell(world, helper, 'worker');
    expect((await run(`${up('origin')}; ${down('origin')}`)).output).toContain('"path":');
    expect(existsSync(path.join(server(SSH_ADDRESS), hashOf(BIG)))).toBe(true);
  });
});
