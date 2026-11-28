import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { sourceFiles } from './src/main/testing/source-files';

// A renderer key handler reads `event.key` through caselessKey, or a letter it matches does nothing
// with Caps Lock on (shortcuts.ts says why). These are the raw reads still made, every one of them
// today, per file: a named key (Enter, an arrow) or a character typed on to a pane or a box, which
// keeps its case. A new raw read raises a count and fails, a switch, a Map lookup or an `===` alike;
// a file that moves a read behind caselessKey lowers its count in the same change.
const RAW_READS: Record<string, number> = {
  'src/renderer/app/anchored-popup.ts': 1,
  'src/renderer/app/overlay.ts': 5,
  'src/renderer/app/update-view.ts': 2,
  'src/renderer/app/whats-new-view.ts': 2,
  'src/renderer/board/board-detail.ts': 3,
  'src/renderer/board/card-editor.ts': 3,
  'src/renderer/board/filter-dialog.ts': 2,
  'src/renderer/browser/browser-view.ts': 4,
  'src/renderer/chat/chat-agents-view.ts': 3,
  'src/renderer/chat/chat-ask-view.ts': 4,
  'src/renderer/chat/chat-attachments.ts': 2,
  'src/renderer/chat/chat-view.ts': 7,
  'src/renderer/chat/chat-workflow-view.ts': 3,
  'src/renderer/drawer/data-viewer.ts': 1, // into dataKey, which reads its letter through caselessKey
  'src/renderer/drawer/drawer-view.ts': 1,
  'src/renderer/errors/status-error.ts': 1,
  'src/renderer/keys/help.ts': 2,
  'src/renderer/keys/which-key.ts': 1,
  'src/renderer/manager/command-view.ts': 1,
  'src/renderer/manager/manager-view.ts': 1,
  'src/renderer/notes/notes-view.ts': 1,
  'src/renderer/settings/settings-view.ts': 2,
};

// Where caselessKey is written, and the reads it is made of.
const HELPER = 'src/renderer/keys/shortcuts.ts';

// The names a keystroke goes by in the renderer: a handler's `event`, a helper's `input`.
const KEYSTROKE = new Set(['event', 'input']);

function isCaseless(node: ts.Node): boolean {
  const call = node.parent;
  return ts.isCallExpression(call) && ts.isIdentifier(call.expression) && call.expression.text === 'caselessKey';
}

// How many times a file reads a keystroke's key (`.key`, `['key']`) other than straight into caselessKey.
function rawReads(file: string, source: string): number {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  let count = 0;
  const visit = (node: ts.Node): void => {
    const read = (ts.isPropertyAccessExpression(node) && node.name.text === 'key')
      || (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression)
        && node.argumentExpression.text === 'key');
    if (read && ts.isIdentifier(node.expression) && KEYSTROKE.has(node.expression.text) && !isCaseless(node)) count++;
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return count;
}

describe('renderer key reads', () => {
  it('go through caselessKey, except the counted ones', () => {
    const found: Record<string, number> = {};
    for (const file of sourceFiles('src/renderer')) {
      if (file === HELPER) continue;
      const source = readFileSync(file, 'utf8');
      const count = source.includes('.key') || source.includes("['key']") ? rawReads(file, source) : 0;
      if (count > 0) found[file] = count;
    }
    expect(found).toEqual(RAW_READS);
  });

  it('counts a raw read however it is matched, and not one through caselessKey', () => {
    expect(rawReads('probe.ts', "if (byLabel.get(event.key) || event['key'] === 'd') go();")).toBe(2);
    expect(rawReads('probe.ts', 'switch (caselessKey(event.key)) {}')).toBe(0);
    expect(rawReads('probe.ts', 'go(row.key);')).toBe(0);
  });
});
