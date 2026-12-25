// A word as it starts a line: `high` as `High`.
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
