import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { keyHandlers, readsKey } from './src/main/testing/key-handlers';
import { sourceFiles } from './src/main/testing/source-files';

// A renderer key handler reads `event.key` through caselessKey, or a letter it matches does nothing
// with Caps Lock on (shortcuts.ts says why). These are the raw reads still made, every one of them
// today, per file: a named key (Enter, an arrow) or a character typed on to a pane or a box, which
// keeps its case. A new raw read raises a count and fails, a switch, a Map lookup or an `===` alike,
// and a letter matched against a raw read fails in any file, since adding one to a counted switch adds
// no read; a file that moves a read behind caselessKey lowers its count in the same change.
const RAW_READS: Record<string, number> = {
  'src/renderer/app/anchored-popup.ts': 1,
  'src/renderer/app/overlay.ts': 5,
  'src/renderer/app/update-view.ts': 2,
  'src/renderer/app/whats-new-view.ts': 2,
  'src/renderer/board/board-detail.ts': 3,
  'src/renderer/board/filter-dialog.ts': 2,
  'src/renderer/browser/browser-view.ts': 4,
  'src/renderer/chat/chat-agents-view.ts': 3,
  'src/renderer/chat/chat-ask-rows.ts': 4,
  'src/renderer/chat/chat-attachments.ts': 2,
  'src/renderer/chat/chat-prompt-view.ts': 7,
  'src/renderer/chat/chat-workflow-view.ts': 3,
  'src/renderer/drawer/comment-chip-strip.ts': 2, // Escape, and named keys into attachmentKey
  'src/renderer/drawer/data-viewer.ts': 1, // into dataKey, which reads its letter through caselessKey
  'src/renderer/drawer/diff-panel.ts': 1, // into panelListKey, through caselessKey
  'src/renderer/drawer/diff-stack.ts': 1, // into diffKey, through caselessKey
  'src/renderer/drawer/diff-viewer.ts': 4, // one into diffKey, which reads its letter through caselessKey
  'src/renderer/drawer/drawer-view.ts': 1,
  'src/renderer/errors/status-error.ts': 1,
  'src/renderer/keys/help.ts': 2,
  'src/renderer/keys/which-key.ts': 1,
  'src/renderer/manager/manager-view.ts': 1,
  'src/renderer/notes/notes-view.ts': 1,
  'src/renderer/parts/parts-demo.ts': 1,
  'src/renderer/parts/rows.ts': 2,
  'src/renderer/parts/text-editor.ts': 2,
  'src/renderer/parts/walk-parts.ts': 1,
  'src/renderer/settings/settings-view.ts': 2,
};

// Where caselessKey is written, and the reads it is made of.
const HELPER = 'src/renderer/keys/shortcuts.ts';

// The names a keystroke goes by in the renderer: a handler's `event`, a helper's `input`.
const KEYSTROKE = new Set(['event', 'input']);

// The parameter an identifier names, from the nearest function that declares one by that name.
function parameterOf(name: ts.Identifier): ts.ParameterDeclaration | undefined {
  for (let node: ts.Node | undefined = name.parent; node !== undefined; node = node.parent) {
    if (!ts.isFunctionLike(node)) continue;
    const parameter = node.parameters.find((each) => ts.isIdentifier(each.name) && each.name.text === name.text);
    if (parameter !== undefined) return parameter;
  }
  return undefined;
}

// Whether an expression is a keystroke: named `event` or `input`, typed KeyboardEvent, or the
// parameter of a key handler (keyHandlers), whatever it is called (`(e) => e.key`).
function isKeystrokeIn(handlers: Set<ts.Node>): (expression: ts.Expression) => boolean {
  return (expression) => {
    if (!ts.isIdentifier(expression)) return false;
    if (KEYSTROKE.has(expression.text)) return true;
    const parameter = parameterOf(expression);
    return parameter !== undefined && (parameter.type?.getText() === 'KeyboardEvent' || handlers.has(parameter.parent));
  };
}

function isCaseless(node: ts.Node): boolean {
  const call = node.parent;
  return ts.isCallExpression(call) && ts.isIdentifier(call.expression) && call.expression.text === 'caselessKey';
}

// A one-character string with a capital, the kind Caps Lock turns into one.
function isLetter(node: ts.Node | undefined): boolean {
  return node !== undefined && ts.isStringLiteralLike(node) && node.text.length === 1
    && node.text.toLowerCase() !== node.text.toUpperCase();
}

const EQUALITY = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken,
]);

// How many times a file reads a keystroke's key raw, and how many of those it matches against a letter
// (`case 'o':` under a raw `switch`, `=== 'o'`): a counted file adding a letter adds no read.
function rawReads(file: string, source: string): { reads: number; letters: number } {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const isKeystroke = isKeystrokeIn(new Set(keyHandlers(tree)));
  // A read of a keystroke's key other than straight into caselessKey.
  const isRawRead = (node: ts.Node): boolean => readsKey(node, isKeystroke) && !isCaseless(node);
  // The local names `const { key } = event` binds, matched against a letter as the read itself.
  const boundKeys = new Set<string>();
  const isMatchedRead = (node: ts.Node): boolean => isRawRead(node) || (ts.isIdentifier(node) && boundKeys.has(node.text));
  const found = { reads: 0, letters: 0 };
  const visit = (node: ts.Node): void => {
    if (isRawRead(node)) {
      found.reads++;
      if (ts.isVariableDeclaration(node) && ts.isObjectBindingPattern(node.name)) {
        for (const element of node.name.elements) {
          if ((element.propertyName ?? element.name).getText() === 'key' && ts.isIdentifier(element.name)) boundKeys.add(element.name.text);
        }
      }
    }
    if (ts.isSwitchStatement(node) && isMatchedRead(node.expression)) {
      found.letters += node.caseBlock.clauses.filter((clause) => ts.isCaseClause(clause) && isLetter(clause.expression)).length;
    }
    if (ts.isBinaryExpression(node) && EQUALITY.has(node.operatorToken.kind)
      && ((isMatchedRead(node.left) && isLetter(node.right)) || (isMatchedRead(node.right) && isLetter(node.left)))) {
      found.letters++;
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

describe('renderer key reads', () => {
  it('go through caselessKey, except the counted ones', () => {
    const found: Record<string, number> = {};
    const letters: Record<string, number> = {};
    for (const file of sourceFiles('src/renderer')) {
      if (file === HELPER) continue;
      const source = readFileSync(file, 'utf8');
      if (!/\bkey\b/.test(source)) continue;
      const { reads, letters: matched } = rawReads(file, source);
      if (reads > 0) found[file] = reads;
      if (matched > 0) letters[file] = matched;
    }
    expect(found).toEqual(RAW_READS);
    expect(letters, 'a raw read matched against a letter').toEqual({});
  });

  it('counts a raw read however it is matched, and not one through caselessKey', () => {
    expect(rawReads('probe.ts', "if (byLabel.get(event.key) || event['key'] === 'd') go();")).toEqual({ reads: 2, letters: 1 });
    expect(rawReads('probe.ts', "switch (caselessKey(event.key)) { case 'o': }")).toEqual({ reads: 0, letters: 0 });
    expect(rawReads('probe.ts', 'go(row.key);')).toEqual({ reads: 0, letters: 0 });
  });

  it('counts a keystroke by any name, and a key taken apart from one', () => {
    expect(rawReads('probe.ts', "a.addEventListener('keydown', (e) => { if (e.key === 'd') go(); });")).toEqual({ reads: 1, letters: 1 });
    expect(rawReads('probe.ts', 'function on(k: KeyboardEvent) { go(k.key); }')).toEqual({ reads: 1, letters: 0 });
    expect(rawReads('probe.ts', 'const { key } = event; go(key);')).toEqual({ reads: 1, letters: 0 });
    expect(rawReads('probe.ts', "const { key } = event; if (key === 'd') go();")).toEqual({ reads: 1, letters: 1 });
    expect(rawReads('probe.ts', "const { key: pressed } = event; switch (pressed) { case 'd': }")).toEqual({ reads: 1, letters: 1 });
    expect(rawReads('probe.ts', 'rows.map((e) => e.key);')).toEqual({ reads: 0, letters: 0 });
  });

  it('fails a letter matched against a raw read, and not a named key or a digit', () => {
    expect(rawReads('probe.ts', "switch (event.key) { case 'Enter': case '1': case 'o': }").letters).toBe(1);
    expect(rawReads('probe.ts', "if ('D' !== input.key || event.key === ' ') go();").letters).toBe(1);
  });
});
