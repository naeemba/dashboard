import { describe, expect, it } from 'vitest';
import { findInPage as findOrRefuse, findPattern, foundText, matchingLines, type Found } from './page-find';
import type { ReaderNode } from './page-reader';

const page = (tree: ReaderNode) => ({ title: 'Senior engineer', url: 'https://example.com/jobs/7', tree, screens: 1 });
const pattern = (typed: string): RegExp => {
  const made = findPattern(typed);
  if (!(made instanceof RegExp)) throw new Error(made.refused);
  return made;
};

const findInPage = (...args: Parameters<typeof findOrRefuse>): Found => {
  const found = findOrRefuse(...args);
  if ('refused' in found) throw new Error(found.refused);
  return found;
};

const JOB: ReaderNode = ['main', [
  ['p', ['Remote, Europe.']],
  ['h2', ['About the role']],
  ['p', ['You will build the billing service.']],
  ['p', ['You will own its on-call rota.']],
  ['p', ['You will join a team of six.']],
  ['p', ['You will mentor two engineers.']],
  ['p', ['You will write the docs.']],
  ['h2', ['Pay']],
  ['ul', [['li', ['Salary: 90k to 110k']], ['li', ['Equity']]]],
  ['h2', ['Benefits']],
  ['table', [['tr', [['th', ['Perk']], ['th', ['Amount']]]], ['tr', [['td', ['Learning']], ['td', ['1k a year']]]]]],
]];

describe('findPattern', () => {
  it('finds text in any case, its regex characters meant literally', () => {
    expect(pattern('SALARY').test('Salary: 90k')).toBe(true);
    expect(pattern('1k (a').test('1k (a year)')).toBe(true);
  });

  it('reads /source/flags as a regular expression in any case, dropping g and y', () => {
    expect(pattern('/sal(ary)?: \\d+k/').test('SALARY: 90k')).toBe(true);
    expect(pattern('/equity/gy').flags).toBe('i');
  });

  it('refuses nothing to look for and a regular expression that does not compile', () => {
    expect(findPattern('  ')).toEqual({ refused: '--find takes the text or /regex/ to look for' });
    expect(findPattern('/(/')).toMatchObject({ refused: expect.stringMatching(/^--find \/\(\/ is not a regular expression: /) });
  });
});

describe('findInPage', () => {
  it('shows each match under its heading with a block either side from its own section', () => {
    const found = findInPage(page(JOB), pattern('salary'), 4000);
    expect(found.matches).toBe(1);
    expect(found.text).toBe(['# Senior engineer', 'https://example.com/jobs/7', '', '## Pay', '- Salary: 90k to 110k', '- Equity'].join('\n'));
  });

  it('marks blocks left out between two shown ones of a section, and keeps text before any heading', () => {
    const found = findInPage(page(JOB), pattern('/remote|billing|docs/'), 4000);
    expect(found.matches).toBe(3);
    expect(found.text.split('\n').slice(3)).toEqual([
      'Remote, Europe.',
      '',
      '## About the role',
      'You will build the billing service.',
      'You will own its on-call rota.',
      '…',
      'You will mentor two engineers.',
      'You will write the docs.',
    ]);
  });

  it('shows a matching heading once, with the block after it, and a table row with its neighbour', () => {
    expect(findInPage(page(JOB), pattern('benefits'), 4000).text.split('\n').slice(3)).toEqual(['## Benefits', '| Perk | Amount |']);
    expect(findInPage(page(JOB), pattern('learning'), 4000).text.split('\n').slice(3))
      .toEqual(['## Benefits', '| Perk | Amount |', '| Learning | 1k a year |']);
  });

  it('cuts what it found at the budget, and counts the whole page apart', () => {
    const found = findInPage(page(JOB), pattern('you will'), 20);
    expect(found.cut).toBe(true);
    expect(found.tokens).toBeLessThan(found.pageTokens);
  });
});

describe('matchingLines', () => {
  it('gives up on a pattern that backtracks past its time, rather than hold the app', () => {
    expect(matchingLines(['Salary', 'Equity'], pattern('salary'))).toEqual([true, false]);
    expect(matchingLines([`${'a'.repeat(40)}!`], pattern('/(a+)+$/'), 50)).toBeNull();
  });
});

describe('foundText', () => {
  it('says how many matched and that the rest was left out, or that nothing matched', () => {
    const one = findInPage(page(JOB), pattern('salary'), 4000);
    expect(foundText(4, one, 'salary', 4000).split('\n')[0])
      .toBe(`tab 4: 1 match for salary, ~${one.tokens} tokens; the rest of the page's ~${one.pageTokens} left out`);
    const none = findInPage(page(JOB), pattern('visa'), 4000);
    expect(foundText(4, none, 'visa', 4000, true).split('\n').slice(0, 4)).toEqual([
      `tab 4: no match for visa in ~${none.pageTokens} tokens`,
      'short for this page: content may load on scroll, try --scroll',
      '',
      '# Senior engineer',
    ]);
    const cut = findInPage(page(JOB), pattern('you will'), 20);
    expect(foundText(4, cut, 'you will', 20).split('\n')[0]).toContain('5 matches for you will, ~20 of ~');
  });
});
