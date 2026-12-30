// The line a card file puts above each comment: card-file.mjs splits a card at it, and the markdown
// viewer draws it small. Plain JavaScript, because scripts/cards-at.mjs loads card-file.mjs under node
// without a build; comment-marker.d.mts gives src/ its types.
export const MARKER_LINE = /^<!-- comment(?: (.+))? -->$/;
