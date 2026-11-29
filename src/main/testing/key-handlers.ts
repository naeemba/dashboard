import ts from 'typescript';

// How the tests that hold renderer key handlers to a rule (key-modifiers.test.ts, letter-keys.test.ts)
// read the source, so both see the same handlers and the same reads of a key.

// Whether a node reads a keystroke's key: `.key`, `['key']` or `const { key } =`, on an expression
// `isKeystroke` says is one.
export function readsKey(node: ts.Node, isKeystroke: (expression: ts.Expression) => boolean): boolean {
  if (ts.isPropertyAccessExpression(node)) return node.name.text === 'key' && isKeystroke(node.expression);
  if (ts.isElementAccessExpression(node)) {
    return ts.isStringLiteralLike(node.argumentExpression) && node.argumentExpression.text === 'key' && isKeystroke(node.expression);
  }
  return ts.isVariableDeclaration(node) && node.initializer !== undefined && ts.isObjectBindingPattern(node.name)
    && node.name.elements.some((element) => (element.propertyName ?? element.name).getText() === 'key')
    && isKeystroke(node.initializer);
}

// Whether a `keys` value sits in an object literal passed straight to viewerOverlay.
function isViewerOption(value: ts.Expression): boolean {
  const object = value.parent.parent;
  const call = object?.parent;
  return ts.isObjectLiteralExpression(object) && call !== undefined && ts.isCallExpression(call)
    && ts.isIdentifier(call.expression) && call.expression.text === 'viewerOverlay';
}

// Whether a handler is written where it is passed, so its body can be read.
export function isInline(handler: ts.Expression): handler is ts.ArrowFunction | ts.FunctionExpression {
  return ts.isArrowFunction(handler) || ts.isFunctionExpression(handler);
}

// Every keydown listener, `onkeydown` and viewer `keys` option in a parsed file. A `keys:` that is not
// a function is some other object's field, not a handler, unless the object is the option passed to
// viewerOverlay.
export function keyHandlers(tree: ts.SourceFile): ts.Expression[] {
  const found: ts.Expression[] = [];
  const option = (value: ts.Expression): void => {
    if (isInline(value) || isViewerOption(value)) found.push(value);
  };
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'addEventListener') {
      const [event, handler] = node.arguments;
      if (event !== undefined && ts.isStringLiteralLike(event) && event.text === 'keydown' && handler !== undefined) found.push(handler);
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
      && ts.isPropertyAccessExpression(node.left) && node.left.name.text === 'onkeydown') found.push(node.right);
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && node.name.text === 'keys') option(node.initializer);
    if (ts.isShorthandPropertyAssignment(node) && node.name.text === 'keys') option(node.name);
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}
