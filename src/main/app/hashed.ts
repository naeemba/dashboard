import { createHash } from 'node:crypto';

// A short name for a text of any length, the same each time: for a path that has a limit, or may not hold
// the text itself.
export const hashed = (text: string, length: number): string => createHash('sha256').update(text).digest('hex').slice(0, length);
