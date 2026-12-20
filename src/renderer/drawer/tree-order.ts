// The order of the names in one folder of the Explorer's tree: its README first, so the index of a
// feature leads the feature, then by name as VS Code's Explorer sorts, case ignored and the numbers in
// a name read as numbers, `file2` before `file10`. Quick open and the @ list rank by their own.
const README = /^readme\.md$/i;
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function treeOrder(one: string, other: string): number {
  return Number(README.test(other)) - Number(README.test(one)) || byName.compare(one, other);
}
