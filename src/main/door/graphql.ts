import { PUSHING_OFF } from './door-protocol';

// What a GraphQL document changes, read far enough to hold it to a list. Strings and comments are taken out
// first: a brace in the body of a comment is no brace of the query.

const TEXT = /"""(?:\\"""|[\s\S])*?"""|"(?:\\.|[^"\\\n])*"|#[^\n\r]*/g;
const WORDS = /\.\.\.|[A-Za-z_]\w*|[{}()[\]:@$!=|&]/g;

// Its names and signs, without what stands in a string or a comment.
export const wordsOf = (query: string): string[] => query.replace(TEXT, ' "" ').match(WORDS) ?? [];

// What agents do to a pull request's review. A name is all there is to go by: the ids in a query do not say
// which repository they are of.
const MAY_CHANGE = new Set([
  'resolveReviewThread', 'unresolveReviewThread', 'addPullRequestReviewThreadReply', 'addPullRequestReviewThread', 'addPullRequestReview',
  'addPullRequestReviewComment', 'submitPullRequestReview', 'updatePullRequestReviewComment', 'addComment', 'updateIssueComment',
  'minimizeComment', 'unminimizeComment', 'markPullRequestReadyForReview', 'convertPullRequestToDraft', 'addReaction', 'removeReaction',
]);

// The fields at the top of each mutation, or null when they cannot be told (a fragment in their place).
function changedBy(query: string): string[] | null {
  const words = wordsOf(query);
  const found: string[] = [];
  let braces = 0;
  let round = 0;
  let isMutation = false;
  for (const [index, word] of words.entries()) {
    if (word === '(' || word === '[') round += 1;
    else if (word === ')' || word === ']') round -= 1;
    else if (round > 0) continue;
    else if (word === '{') braces += 1;
    else if (word === '}') {
      braces -= 1;
      if (braces === 0) isMutation = false;
    } else if (braces === 0) isMutation ||= word === 'mutation';
    else if (braces === 1 && isMutation) {
      if (word === '...') return null;
      // `name:` gives the field after it another name, and `@name` is a directive.
      if (/^\w/.test(word) && words[index + 1] !== ':' && words[index - 1] !== '@') found.push(word);
    }
  }
  return braces === 0 && round === 0 ? found : null;
}

export function graphqlRefusal(query: string, mayWrite: boolean, mayChange: ReadonlySet<string> = MAY_CHANGE): string | null {
  // GraphQL ends a comment at a lone carriage return, and the two forges do not: they would read fields out of what
  // is a string here.
  if (/\r(?!\n)/.test(query)) return 'the app cannot tell where a comment in this query ends. End its lines with \\n, not with \\r alone';
  // A forge that lets a string go over a line's end reads other fields than the ones seen here.
  if (query.replace(TEXT, '').includes('"')) return 'the app cannot tell where a string in this query ends. Write a line break in one as \\n, or give it as a variable';
  const changes = changedBy(query);
  if (changes === null) return 'the app cannot tell what this query changes. Write each change by its name, without a fragment in its place';
  if (changes.length > 0 && !mayWrite) return PUSHING_OFF;
  const other = changes.find((name) => !mayChange.has(name));
  return other === undefined ? null : `the app does not send ${other} for agents. It sends: ${[...mayChange].join(', ') || 'no change in GraphQL, but there are commands for the common ones'}`;
}
