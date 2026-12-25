import { readFileSync } from 'node:fs';
import { text } from 'node:stream/consumers';
import { failureText } from '../../shared/errors/failure';
import { callApp, codeOf } from './call-app';
import type { DoorFacts } from './door-protocol';
import { ghFiles } from './gh-command';
import { realGit } from './real-git';

// `gh` as the agent finds it: the app runs it outside, with the person's sign-in. What the words say about
// files is read here, where the agent may read.

const ABOUT_ITSELF = ['help', 'version', '--version', '--help', '-h', 'completion'];

export async function runGhHelper(door: string, facts: DoorFacts, words: string[]): Promise<number> {
  if (facts.gh !== null && (words.length === 0 || ABOUT_ITSELF.includes(words[0]) || words.includes('--help'))) return realGit(facts.gh, []).run(words);
  const files: Record<string, string> = {};
  for (const name of ghFiles(words)) {
    try {
      files[name] ??= name === '-' ? await text(process.stdin) : readFileSync(name, 'utf8');
    } catch (error: unknown) {
      return codeOf({ refused: `${name} could not be read: ${failureText(error)}` }, 'gh');
    }
  }
  const branch = realGit(facts.git, ['-C', facts.folder]).tryAnswer('symbolic-ref', '--short', '-q', 'HEAD')?.trim() ?? null;
  return codeOf(await (await callApp(door, { type: 'gh', words, files, branch })).reply, 'gh');
}
