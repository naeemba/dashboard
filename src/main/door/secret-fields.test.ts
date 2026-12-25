import { execFileSync, spawnSync } from 'node:child_process';
import { Readable } from 'node:stream';
import { text } from 'node:stream/consumers';
import { describe, expect, it } from 'vitest';
import { HIDDEN, hideInFlags, hidingFields, secretFieldRefusal } from './secret-fields';

const project = {
  id: 5, runners_token: 'GR1348941abc', name: 'a "token": "b"', ci_job_token_scope_enabled: true, description: null,
  namespace: { path: 'group', runners_token: 'a\\"b', token_expires_at: '2026-12-25' }, big: 12,
};
const hidden = { ...project, runners_token: HIDDEN, namespace: { ...project.namespace, runners_token: HIDDEN } };

const through = (pieces: (string | Buffer)[]): Promise<string> => text(Readable.from(pieces.map((piece) => Buffer.from(piece))).pipe(hidingFields()));

describe('an answer with fields that hold a secret', () => {
  it('has their text replaced, and nothing else', async () => {
    expect(JSON.parse(await through([JSON.stringify([project, project])]))).toEqual([hidden, hidden]);
    expect(await through([JSON.stringify(project, null, 2)])).toBe(JSON.stringify(hidden, null, 2));
  });

  it('is the same wherever it is cut into pieces', async () => {
    const whole = JSON.stringify(project);
    const expected = JSON.stringify(hidden);
    for (let at = 0; at <= whole.length; at += 1) expect(await through([whole.slice(0, at), whole.slice(at)]), String(at)).toBe(expected);
    expect(await through([...whole])).toBe(expected);
  });

  // `--include` prints the headers first, and `--paginate` one page after the other.
  it('may have headers before it and more pages after it', async () => {
    const page = '[{"token":"abc"}]';
    const clean = `[{"token":"${HIDDEN}"}]`;
    expect(await through([`HTTP/2.0 200 OK\nX-Odd: "\r\n\r\n${page}${page}\n${page}`])).toBe(`HTTP/2.0 200 OK\nX-Odd: "\r\n\r\n${clean}${clean}\n${clean}`);
  });

  it.each([
    ['{"token":""}', '{"token":""}'], ['{"token":null,"secret":7}', '{"token":null,"secret":7}'], ['{"token":{"id":"x"}}', '{"token":{"id":"x"}}'],
    ['{"a":"token","b":"c"}', '{"a":"token","b":"c"}'], ['["token","b"]', '["token","b"]'], [String.raw`{"body":"\"token\":\"x\""}`, String.raw`{"body":"\"token\":\"x\""}`],
  ])('%s becomes %s', async (from, to) => expect(await through([from])).toBe(to));

  it('keeps the bytes of what is no JSON', async () => {
    const bytes = Buffer.from(Array.from({ length: 1024 }, (_, at) => (at * 7) % 256));
    const out = Readable.from([bytes]).pipe(hidingFields());
    expect(Buffer.concat(await out.toArray() as Buffer[])).toEqual(bytes);
  });

  it('goes by names from the documents of both forges', async () => {
    const secret = [
      'runners_token', 'token', 'invite_token', 'pin', 'temp_clone_token', 'temp_download_token', 'secret', 'slack_app_signing_secret', 'elasticsearch_password', 'akismet_api_key',
      'elasticsearch_aws_secret_access_key', 'external_auth_client_key', 'external_auth_client_key_pass', 'mailgun_signing_key', 'recaptcha_private_key',
    ];
    const open = [
      'key', 'public_key', 'recaptcha_site_key', 'token_expires_at', 'token_name', 'personal_access_token_prefix', 'secret_type', 'secret_scanning_push_protection', 'analysis_key', 'pinned',
      'organization_secrets', 'raw_key', 'access_tokens_url',
    ];
    for (const name of [...secret, ...open]) expect(await through([`{"${name}":"x"}`]), name).toBe(`{"${name}":"${secret.includes(name) ? HIDDEN : 'x'}"}`);
  });
});

describe('a jq program, which the forge\'s own program runs before the app sees an answer', () => {
  const flags = (...programs: string[]): { name: string; value: string }[] => programs.map((value) => ({ name: 'jq', value }));
  const programOf = (one: string): string => hideInFlags(flags(one)).flags[0].value ?? '';

  it('is given the answer with the text hidden, so what it prints need not be looked at', () => {
    const { flags: [first, other], hidesFields } = hideInFlags([...flags('.token'), { name: 'method', value: 'GET' }]);
    expect(first.value).toMatch(/^walk\(.* \| \(\.token\n\)$/s);
    expect(other).toEqual({ name: 'method', value: 'GET' });
    expect(hidesFields).toBe(false);
  });

  // The last one counts, an empty one is none, and `glab` leaves the program out for ndjson.
  it('leaves the look to the app where the program may not run', () => {
    for (const none of [flags(), flags(''), flags(' '), flags('.', ''), [...flags('.'), { name: 'output', value: 'ndjson' }]]) expect(hideInFlags(none).hidesFields, JSON.stringify(none)).toBe(true);
    expect(hideInFlags(flags('')).flags).toEqual(flags(''));
  });

  it.skipIf(spawnSync('jq', ['--version']).status !== 0)('cannot get at the text under another name', () => {
    const answer = JSON.stringify([project]);
    const run = (program: string): string => execFileSync('jq', ['-c', programOf(program)], { input: answer, encoding: 'utf8', stdio: 'pipe' });
    expect(JSON.parse(run('.'))).toEqual([hidden]);
    for (const program of [
      '.[0].runners_token', '.[0] | {x: .runners_token}', '.[0]["runners_" + "token"] | explode', '[.. | strings] | map(@base64)', 'tostring | @base64', '.[0] as {runners_token: $x} | $x',
      '.) | (.', '.), (.', '. # a comment', 'def f: .; f', '.[0] // . | .[] | tostring',
    ]) {
      const said = run(program);
      for (const one of [project.runners_token, Buffer.from(project.runners_token).toString('base64').slice(0, 12), '71,82,49,51']) expect(said, program).not.toContain(one);
    }
    expect(run('.[0].name')).toBe(`${JSON.stringify(project.name)}\n`);
  });
});

describe('a query of GraphQL', () => {
  it.each([
    ['{project{runnersToken}}', 'runnersToken'], ['{project{x:runnersToken}}', 'runnersToken'], ['{repository{tempCloneToken}}', 'tempCloneToken'],
    ['{a{...B}} fragment B on C{verificationToken}', 'verificationToken'], ['{a(b:"}"){privateKey}}', 'privateKey'],
    ['{project{ciJobTokenScopeAllowlist{id}}}', null], ['mutation{addComment(body:"the token")}', null], ['{a # token\n}', null], ['{a{pageInfo{endCursor}}}', null],
  ])('%s asks for the secret %s', (query, field) => expect(secretFieldRefusal(query)).toEqual(field === null ? null : expect.stringContaining(field)));
});
