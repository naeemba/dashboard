// The text as a person has to see it before it runs (board-decision-24): a character that draws nothing or turns
// the line around is written out, or an agent would read words that the person agreeing to them could not. The
// two joiners stay, as Persian text and emoji are written with them.
export function shownInstruction(text: string): string {
  return text.replace(/[^\P{C}\n\t\u200C\u200D]/gu, (character) => `⟨U+${(character.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}⟩`);
}
