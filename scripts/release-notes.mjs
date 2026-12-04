// What the release workflow writes: the CHANGELOG.md section and the release body. Kept apart from
// release-notes-step.mjs, which reads files and arguments, so the rules can be tested.

const header = '# Changelog\n';

// The new section goes first, under the header, so the file reads newest first. A changelog that does
// not exist yet (the first release) starts with the header.
export function changelogWith(changelog, tag, date, notes) {
  const rest = changelog.startsWith(header) ? changelog.slice(header.length).replace(/^\n+/, '') : changelog;
  // GitHub's notes open with `## What's Changed`; one level down nests them under their version.
  const section = `## ${tag} (${date})\n\n${notes.trim().replace(/^## /gm, '### ')}\n`;
  return `${header}\n${section}${rest ? `\n${rest}` : ''}`;
}

// One line per platform, each link one of that platform's files. Squirrel's RELEASES and .nupkg are its
// update feed, not something a person downloads, so they get no link. `leg` is the release.yml job
// that builds it.
const platforms = [
  { name: 'macOS (Apple silicon)', leg: 'build (macos)', kinds: [['dmg', /\.dmg$/], ['zip', /-darwin-.*\.zip$/]] },
  { name: 'Windows (x64)', leg: 'build (windows)', kinds: [['installer', /Setup\.exe$/]] },
  { name: 'Linux (x64)', leg: 'build (linux)', kinds: [['deb', /\.deb$/], ['rpm', /\.rpm$/], ['zip', /-linux-.*\.zip$/]] },
];

// `lateLegs` are the legs GitHub gave no runner, as runnerlessLegs names them: the release is published
// without them, so their platform says it is still building (workflow-decision-17).
export function downloadsSection(assetNames, repository, tag, lateLegs = '') {
  const link = (name) => `https://github.com/${repository}/releases/download/${tag}/${encodeURIComponent(name)}`;
  const late = lateLegs.split(', ');
  const lines = platforms.flatMap(({ name, leg, kinds }) => {
    if (late.includes(leg)) return [`- ${name}: coming shortly`];
    const links = kinds.flatMap(([label, pattern]) =>
      assetNames.filter((asset) => pattern.test(asset)).map((asset) => `[${label}](${link(asset)})`),
    );
    return links.length === 0 ? [] : [`- ${name}: ${links.join(' · ')}`];
  });
  return `## Downloads\n\n${lines.join('\n')}\n`;
}

// The steps themselves live once, in README.md's Install section.
function unsignedSection(repository) {
  return `## Unsigned builds

These builds are not signed, so macOS and Windows warn once before the first launch. [Install](https://github.com/${repository}#install) says what to click.
`;
}

export function releaseBody(notes, assetNames, repository, tag, lateLegs = '') {
  return [downloadsSection(assetNames, repository, tag, lateLegs), unsignedSection(repository), notes.trim() + '\n'].join('\n');
}

// The board's cards as they were at a tag, read through `git(...args)`, which returns stdout and throws
// on a non-zero exit. No tag (the first release) or no cards folder at the tag is an empty board; any
// other failure (a tag missing from the clone) throws, so a release never lists every Done card.
export function cardsAt(tag, cardsFolder, git) {
  if (!tag) return [];
  try {
    git('cat-file', '-e', `${tag}:${cardsFolder}`);
  } catch {
    git('cat-file', '-e', `${tag}^{commit}`);
    return [];
  }
  return git('ls-tree', '--name-only', `${tag}:${cardsFolder}`)
    .split('\n')
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(git('show', `${tag}:${cardsFolder}/${name}`)));
}

// The cards that reached Done between two boards: in Done now, and not in Done (or not on the board)
// before. A subtask is part of its parent's line, so only cards with no parent count. Oldest move first,
// by updatedAt, which is as near to "when it reached Done" as a card file says.
export function cardsReachedDone(before, now) {
  const doneBefore = new Set(before.filter((card) => card.column === 'Done').map((card) => card.id));
  return now
    .filter((card) => card.column === 'Done' && !card.parent && !doneBefore.has(card.id))
    .sort((first, second) => String(first.updatedAt).localeCompare(String(second.updatedAt)));
}

// A "What's new" list of those cards' titles above GitHub's pull request list. No cards, no list.
export function notesWithWhatsNew(notes, cards) {
  if (cards.length === 0) return notes;
  return `## What's new\n\n${cards.map((card) => `- ${card.title}`).join('\n')}\n\n${notes.trim()}\n`;
}
