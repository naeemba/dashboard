import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { sourceFiles } from './src/main/testing/source-files';

// A renderer switch on a key that has a letter case reads the key through caselessKey, or the letter
// does nothing with Caps Lock on (shortcuts.ts says why). A switch counts as one on a key when a case
// names a key: Enter, Escape, or an arrow.
const NAMED = /^(Enter|Escape|Arrow\w+)$/;

function caseTexts(node: ts.SwitchStatement): string[] {
  return node.caseBlock.clauses.flatMap((clause) =>
    ts.isCaseClause(clause) && ts.isStringLiteralLike(clause.expression) ? [clause.expression.text] : []);
}

function uncaselessSwitches(file: string, source: string): string[] {
  if (!source.includes('switch')) return [];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    const read = ts.isSwitchStatement(node) ? node.expression : undefined;
    const caseless = read !== undefined && ts.isCallExpression(read) && ts.isIdentifier(read.expression)
      && read.expression.text === 'caselessKey';
    if (ts.isSwitchStatement(node) && !caseless) {
      const texts = caseTexts(node);
      if (texts.some((text) => NAMED.test(text)) && texts.some((text) => /^[a-zA-Z]$/.test(text))) {
        found.push(`${file}:${tree.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

describe('renderer letter keys', () => {
  it('are read through caselessKey', () => {
    expect(sourceFiles('src/renderer').flatMap((file) => uncaselessSwitches(file, readFileSync(file, 'utf8')))).toEqual([]);
  });

  it('fails a key switch with a letter case read raw, and passes one through caselessKey', () => {
    const probe = (read: string): string[] => uncaselessSwitches('probe.ts', `switch (${read}) { case 'Enter': break; case 'd': break; }`);
    expect(probe('event.key')).toEqual(['probe.ts:1']);
    expect(probe('caselessKey(event.key)')).toEqual([]);
  });
});
