import path from 'node:path';

// What git starts for ssh, from the person's settings, for the app and for the agent's own helper. `command` is a
// command line (`GIT_SSH_COMMAND`, `core.sshCommand`), which git hands to a shell too, and `file` is `GIT_SSH`. Only
// OpenSSH itself is sure to know `-o`.
export function sshProgram(command: string | null | undefined, file: string | undefined): { program: string; before: string[]; isOpenSsh: boolean } {
  if (command) return { program: '/bin/sh', before: ['-c', `${command} "$@"`, command], isOpenSsh: path.basename(command.trim().split(/\s/)[0]) === 'ssh' };
  const program = file || 'ssh';
  return { program, before: [], isOpenSsh: path.basename(program) === 'ssh' };
}
