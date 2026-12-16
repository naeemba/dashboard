// The JSON a line holds, or undefined for one that is no JSON: a hook's input, a transcript entry.
export function parsedJson(line: string): unknown {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
}
