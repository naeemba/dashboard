import type { Action } from '../../shared/keys/actions';

// One screen's own keys: the actions whose kind starts with its prefix. A screen view narrows to these
// and switches over them with a `never` default, so a new `command-*` kind its view forgets fails the
// typecheck rather than reaching the view and doing nothing.
export type ActionOf<Prefix extends string> = Extract<Action, { kind: `${Prefix}-${string}` }>;

export function isActionOf<Prefix extends string>(action: Action, prefix: Prefix): action is ActionOf<Prefix> {
  return action.kind.startsWith(`${prefix}-`);
}
