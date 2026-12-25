import { readFileSync } from 'node:fs';
import { text } from 'node:stream/consumers';
import { failureText } from '../../shared/errors/failure';
import { callApp, codeOf } from './call-app';
import type { DoorFacts } from './door-protocol';
import { ghFiles } from './gh-command';
import { glabFiles } from './glab-command';
import { currentBranch, realGit } from './real-git';

// `gh` and `glab` as the agent finds them: the app runs them outside, with the person's sign-in. What the words say about
// files is read here, where the agent may read.

const ABOUT_ITSELF = ['help', 'version', '--version', '--help', '-h', 'completion'];

export async function runForgeHelper(program: 'gh' | 'glab', door: string, facts: DoorFacts, words: string[]): Promise<number> {
  const real = facts[program];
  if (real !== null && (words.length === 0 || ABOUT_ITSELF.includes(words[0]) || words.includes('--help'))) return realGit(real, []).run(words);
  const files: Record<string, string> = {};
  for (const name of (program === 'gh' ? ghFiles : glabFiles)(words)) {
    try {
      files[name] ??= name === '-' ? await text(process.stdin) : readFileSync(name, 'utf8');
    } catch (error: unknown) {
      return codeOf({ refused: `${name} could not be read: ${failureText(error)}` }, program);
    }
  }
  const branch = currentBranch(realGit(facts.git, ['-C', facts.folder]));
  return codeOf(await (await callApp(door, { type: program, words, files, branch })).reply, program);
}
