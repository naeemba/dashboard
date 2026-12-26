// The parts of screenshot.mjs that decide something: its arguments, the files a run writes, the tree
// pushed to the screenshots branch and the link a pull request shows. Pinned by screenshot-plan.test.mjs.

export const USAGE = 'usage: screenshot.mjs <out.png> [key | --type <text> | --wait <seconds> ...] [--width <px>] [--theme default|mocha|light|both|dark-and-light] [--look today|v3] [--settle <seconds>] [--push <name>]';

const THEMES = { default: ['default'], mocha: ['mocha'], light: ['light'], both: ['default', 'mocha'], 'dark-and-light': ['default', 'light'] };

// Keys, typed text and waits are steps, run in the order given: `--type "a prompt" Enter --wait 20`
// sends a prompt and shoots the screen twenty seconds into the answer.
export function parseArguments(argv) {
  const options = { out: undefined, steps: [], width: undefined, themes: THEMES.both, look: 'today', settle: 10, push: undefined };
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (!argument.startsWith('--')) {
      if (options.out === undefined) options.out = argument;
      else options.steps.push({ press: argument });
      continue;
    }
    const value = argv[++index];
    if (value === undefined) throw new Error(`${argument} needs a value\n${USAGE}`);
    if (argument === '--theme' && THEMES[value]) options.themes = THEMES[value];
    else if (argument === '--look' && ['today', 'v3'].includes(value)) options.look = value;
    else if (argument === '--settle' && Number(value) >= 0) options.settle = Number(value);
    else if (argument === '--push') options.push = value;
    else if (argument === '--type') options.steps.push({ type: value });
    else if (argument === '--wait' && Number(value) >= 0) options.steps.push({ wait: Number(value) });
    else if (argument === '--width' && Number.isInteger(Number(value)) && Number(value) > 0) options.width = Number(value);
    else throw new Error(`${argument} ${value} is not an option\n${USAGE}`);
  }
  if (!options.out?.endsWith('.png')) throw new Error(USAGE);
  return options;
}

// One theme writes the file named; two put the theme's name before each: shots/open.png is
// shots/default-open.png and shots/mocha-open.png, as the screenshots branches have named them.
export function shotFiles(out, themes) {
  if (themes.length === 1) return [{ theme: themes[0], file: out }];
  const slash = out.lastIndexOf('/') + 1;
  return themes.map((theme) => ({ theme, file: `${out.slice(0, slash)}${theme}-${out.slice(slash)}` }));
}

// `git mktree` input: the branch's files so far, with each pushed file added or replaced by name.
export function treeLines(existing, added) {
  const names = new Set(added.map((entry) => entry.name));
  const kept = existing.filter((line) => line && !names.has(line.split('\t')[1]));
  return [...kept, ...added.map((entry) => `100644 blob ${entry.blob}\t${entry.name}`)];
}

// The picture as a pull request body embeds it, or null when the remote is not on GitHub. The host may
// be an ssh alias of it, github.com-work.
export function rawUrl(remoteUrl, branch, name) {
  const repository = remoteUrl.match(/github\.com[^:/]*[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/)?.[1];
  return repository ? `https://raw.githubusercontent.com/${repository}/${branch}/${name}` : null;
}
