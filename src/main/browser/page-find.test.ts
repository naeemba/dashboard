import { describe, expect, it } from 'vitest';
import { findInPage as findOrRefuse, findPattern, foundText, matchingLines, type Found } from './page-find';
import { estimateTokens, type ReaderNode } from './page-reader';

const page = (tree: ReaderNode) => ({ title: 'Senior engineer', url: 'https://example.com/jobs/7', tree, screens: 1 });
const pattern = (typed: string): RegExp => {
  const made = findPattern(typed);
  if (!(made instanceof RegExp)) throw new Error(made.refused);
  return made;
};

const findInPage = (on: ReturnType<typeof page>, typed: string, maxTokens: number): Found => {
  const found = findOrRefuse(on, typed, pattern(typed), maxTokens);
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

  it('reads a path, whose tail after the last slash is no flags, as text', () => {
    expect(pattern('/jobs/apply').test('see /jobs/apply')).toBe(true);
  });

  it('refuses nothing to look for and a regular expression that does not compile', () => {
    expect(findPattern('  ')).toEqual({ refused: '--find takes the text or /regex/ to look for' });
    expect(findPattern('/(/')).toMatchObject({ refused: expect.stringMatching(/^--find \/\(\/ is not a regular expression: /) });
  });
});

describe('findInPage', () => {
  it('shows each match under its heading with a block either side from its own section', () => {
    const found = findInPage(page(JOB), 'salary', 4000);
    expect(found.matches).toBe(1);
    expect(found.text).toBe(['# Senior engineer', 'https://example.com/jobs/7', '', '## Pay', '- Salary: 90k to 110k', '- Equity'].join('\n'));
  });

  it('marks blocks left out between two shown ones of a section, and keeps text before any heading', () => {
    const found = findInPage(page(JOB), '/remote|billing|docs/', 4000);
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
    expect(findInPage(page(JOB), 'benefits', 4000).text.split('\n').slice(3)).toEqual(['## Benefits', '| Perk | Amount |']);
    expect(findInPage(page(JOB), 'learning', 4000).text.split('\n').slice(3))
      .toEqual(['## Benefits', '| Perk | Amount |', '| Learning | 1k a year |']);
  });

  it('cuts what it found at the budget, and counts the whole page apart', () => {
    const found = findInPage(page(JOB), 'you will', 20);
    expect(found.cut).toBe(true);
    expect(estimateTokens(found.text)).toBeLessThanOrEqual(20);
  });

  it('marks blocks left out between a section heading and its first shown block', () => {
    const pay: ReaderNode = ['main', [['h2', ['Pay']], ...['one', 'two', 'three', 'salary here', 'five'].map((text): ReaderNode => ['p', [text]])]];
    expect(findInPage(page(pay), 'salary', 4000).text.split('\n').slice(3)).toEqual(['## Pay', '…', 'three', 'salary here', 'five']);
  });

  it('takes a # comment inside code for code, not a heading, and prints it fenced', () => {
    const install: ReaderNode = ['main', [['h2', ['Installation']], ['p', ['Run this:']], ['pre', ['# clone it\ngit clone x\ncd x']]]];
    expect(findInPage(page(install), 'git clone', 4000).text.split('\n').slice(3))
      .toEqual(['## Installation', '…', '```', '# clone it', 'git clone x', 'cd x', '```']);
    const thenProse: ReaderNode = ['main', [['h2', ['Installation']], ['pre', ['# clone it\ngit clone x']], ['p', ['Then open it.']]]];
    expect(findInPage(page(thenProse), 'git clone', 4000).text.split('\n').slice(3))
      .toEqual(['## Installation', '```', '# clone it', 'git clone x', '```', 'Then open it.']);
  });

  it('refuses a pattern that backtracks past its time, naming it as typed', () => {
    const long: ReaderNode = ['main', [['p', [`${'a'.repeat(40)}!`]]]];
    expect(findOrRefuse(page(long), '/(a+)+$/', pattern('/(a+)+$/'), 4000))
      .toEqual({ refused: '--find /(a+)+$/ took over 200 ms on this page; try a simpler pattern' });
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
    const one = findInPage(page(JOB), 'salary', 4000);
    expect(foundText(4, one, 'salary', 4000).split('\n')[0])
      .toBe(`tab 4: 1 match for salary, ~${one.tokens} tokens; the rest of the page's ~${one.pageTokens} left out`);
    const none = findInPage(page(JOB), 'visa', 4000);
    expect(foundText(4, none, 'visa', 4000, true).split('\n').slice(0, 4)).toEqual([
      `tab 4: no match for visa in ~${none.pageTokens} tokens`,
      'short for this page: content may load on scroll, try --scroll',
      '',
      '# Senior engineer',
    ]);
    const cut = findInPage(page(JOB), 'you will', 20);
    expect(foundText(4, cut, 'you will', 20).split('\n')[0]).toContain('5 matches for you will, ~20 of ~');
  });
});
