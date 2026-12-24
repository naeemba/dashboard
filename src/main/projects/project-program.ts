import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname } from 'node:path';
import { existingProjects } from '../app/projects';
import { replaceFile } from '../app/replace-file';
import { failureLine } from '../command/failure-line';
import { askNeverStarting, askRunningApp } from '../workers/session-socket';
import { openFoldersRead, runProjectCommand } from './project-cli';
import { OPEN_FOLDERS, PROJECT_REQUEST } from './project-words';
import { knownFolders } from './known-folders';
import { readProjectsFile } from './projects-file';
import { setBase } from '../app/base-branch';

// The whole of the `project` program outside project-cli.ts: read ~/.dashboard/projects.yaml, write
// it for init, add, set and remove, point the project's <remote>/HEAD at set's --base (and keep the remote it names), print the answer, or hand open, close and focus to the app over the socket the `pane`
// noun uses. `dashboard project` is its one door.
export async function runProjectProgram(commandArguments: readonly string[]): Promise<number> {
  try {
    const { text, filePath } = readProjectsFile();
    // Asked without starting the app: one that is not running has nothing open.
    const open = commandArguments[0] === 'list' ? openFoldersRead(await askNeverStarting([PROJECT_REQUEST, OPEN_FOLDERS], process.cwd())) : { folders: [] };
    if (open.unknown !== undefined) process.stderr.write(`cannot tell which projects are open: ${open.unknown}\n`);
    const answer = runProjectCommand(commandArguments, text, filePath, knownFolders, homedir(), existingProjects(open.folders).map((project) => project.path));
    if ('ask' in answer) return await askRunningApp(answer.ask);
    const lines = answer.ok && answer.output !== '' ? [answer.output] : [];
    if (answer.ok && answer.base !== undefined) {
      const { folder, value } = answer.base;
      const { remote, branch } = await setBase(folder, value);
      lines.push(`${remote}/HEAD is ${remote}/${branch} in ${folder}: work there is cut from ${branch}`);
    }
    if (answer.ok && answer.file !== undefined && text !== null) replaceFile(filePath, answer.file);
    else if (answer.ok && answer.file !== undefined) {
      mkdirSync(dirname(filePath), { recursive: true });
      // wx: a file written between the read above and now is still never overwritten.
      writeFileSync(filePath, answer.file, { flag: 'wx' });
    }
    if (answer.ok) process.stdout.write(`${lines.join('\n')}\n`);
    else process.stderr.write(`${answer.message}\n`);
    return answer.ok ? 0 : 1;
  } catch (error: unknown) {
    process.stderr.write(`${failureLine(error)}\n`);
    return 1;
  }
}
