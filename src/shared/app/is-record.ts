// A plain object, and nothing else. A list has string keys too, so Array.isArray has to be asked
// separately or `[1, 2]` reads as `{ "0": 1, "1": 2 }`.
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// A value read off a message that should be a string, or '' when it is missing or something else.
export function stringOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

// A record's text values, the rest left out.
export function textValues(record: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(Object.entries(record).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
}
