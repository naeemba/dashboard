import { describe, expect, it } from 'vitest';
import { PUSHING_OFF } from './door-protocol';
import { graphqlRefusal } from './graphql';

const RESOLVE = 'mutation($id: ID!) { resolveReviewThread(input: {threadId: $id}) { thread { isResolved } } }';

describe('a graphql query of an agent', () => {
  it.each([
    'query { viewer { login } }', '{ repository(owner: "a", name: "b") { mutation: id } }', RESOLVE,
    'mutation { one: resolveReviewThread(input: {threadId: "a"}) { clientMutationId } two: addComment(input: {body: "} deleteRef {", subjectId: "b"}) @include(if: true) { clientMutationId } }',
    'mutation { addComment(input: {body: """a "quote" } deleteRef { \\""" """}) { clientMutationId } } # } mutation { deleteRef',
    '{ viewer { # who\r\n login } }',
  ])('goes through: %s', (query) => expect(graphqlRefusal(query, true)).toBeNull());

  it.each([
    ['mutation { deleteRef(input: {refId: "a"}) { clientMutationId } }', 'deleteRef'],
    ['mutation { resolveReviewThread: deleteRef(input: {refId: "a"}) { clientMutationId } }', 'deleteRef'],
    [`query { viewer { login } } ${RESOLVE} mutation Other { mergePullRequest(input: {}) { clientMutationId } }`, 'mergePullRequest'],
    ['mutation { ...All } fragment All on Mutation { deleteRef(input: {}) { clientMutationId } }', 'cannot tell'],
    ['mutation { resolveReviewThread', 'cannot tell'],
    // Both forges read on to the end of the line, and then what is no string to them.
    ['#\r"""\nmutation{mergePullRequest(input:{}){x}}\n#"""\n', 'where a comment in this query ends'],
  ])('is refused: %s', (query, why) => expect(graphqlRefusal(query, true)).toContain(why));

  it('changes nothing with pushing off, and reads', () => {
    expect(graphqlRefusal(RESOLVE, false)).toBe(PUSHING_OFF);
    expect(graphqlRefusal('{ viewer { login } }', false)).toBeNull();
  });
});
