import { expect, it } from 'vitest';
import { sshProgram } from './ssh-program';

it.each([
  [undefined, undefined, { program: 'ssh', before: [], isOpenSsh: true }],
  ['', '/opt/plink', { program: '/opt/plink', before: [], isOpenSsh: false }],
  ['/usr/bin/ssh -i key', '/opt/plink', { program: '/bin/sh', before: ['-c', '/usr/bin/ssh -i key "$@"', '/usr/bin/ssh -i key'], isOpenSsh: true }],
  ['wrapper ssh', undefined, { program: '/bin/sh', before: ['-c', 'wrapper ssh "$@"', 'wrapper ssh'], isOpenSsh: false }],
])('with the command %j and the file %j', (command, file, expected) => expect(sshProgram(command, file)).toEqual(expected));
