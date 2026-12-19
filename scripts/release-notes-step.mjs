// The release workflow's file and argument handling around release-notes.mjs.
//
//   node scripts/release-notes-step.mjs changelog <tag> <date> <notes file>    rewrites CHANGELOG.md
//   node scripts/release-notes-step.mjs body <repository> <tag> <notes file> <late legs> <asset name>...    prints the body
//   node scripts/release-notes-step.mjs done-cards <previous tag>    prints the cards that reached Done since, as JSON
//   node scripts/release-notes-step.mjs whats-new <cards file> <notes file>    puts those cards on top of the notes
/* global process, console */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cardsReachedDone, changelogWith, notesWithWhatsNew, releaseBody } from './release-notes.mjs';

const boardFolder = '.dashboard/board';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const [step, ...rest] = process.argv.slice(2);
if (step === 'changelog') {
  const [tag, date, notesFile] = rest;
  const changelog = existsSync('CHANGELOG.md') ? readFileSync('CHANGELOG.md', 'utf8') : '';
  writeFileSync('CHANGELOG.md', changelogWith(changelog, tag, date, readFileSync(notesFile, 'utf8')));
} else if (step === 'body') {
  const [repository, tag, notesFile, lateLegs, ...assetNames] = rest;
  process.stdout.write(releaseBody(readFileSync(notesFile, 'utf8'), assetNames, repository, tag, lateLegs));
} else if (step === 'done-cards') {
  const [previousTag] = rest;
  // Loaded here, not above: it needs the yaml package, which only the job running this step installs.
  const { cardsAt } = await import('./cards-at.mjs');
  const cards = cardsReachedDone(cardsAt(previousTag, boardFolder, git), cardsAt('HEAD', boardFolder, git));
  process.stdout.write(JSON.stringify(cards.map(({ title }) => ({ title }))));
} else if (step === 'whats-new') {
  const [cardsFile, notesFile] = rest;
  writeFileSync(notesFile, notesWithWhatsNew(readFileSync(notesFile, 'utf8'), JSON.parse(readFileSync(cardsFile, 'utf8'))));
} else {
  console.error(
    'Usage: release-notes-step.mjs changelog <tag> <date> <notes file> | body <repository> <tag> <notes file> <late legs> <asset>... | done-cards <previous tag> | whats-new <cards file> <notes file>',
  );
  process.exit(1);
}
