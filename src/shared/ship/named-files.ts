// How many files a line names before it counts the rest.
const NAMED_FILES = 5;

// The files a refusal or a notice stopped on, named, so whoever reads it needs no `git status` to
// find out what is in the way. Every line about uncommitted files says them this way, in main and
// on screen alike.
export function namedFiles(files: readonly string[]): string {
  const named = files.slice(0, NAMED_FILES).join(', ');
  return files.length > NAMED_FILES ? `${named} and ${files.length - NAMED_FILES} more` : named;
}
