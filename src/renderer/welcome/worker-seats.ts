// The picture under the two limits of workers: three projects with work, and which of it runs. Null is no limit.

export type Seats = { name: string; tasks: number; running: number };

const BUSY = [['acme-shop', 6], ['weather-api', 5], ['docs-site', 3]] as const;

export function seats(cap: number | null, totalCap: number | null): Seats[] {
  let left = totalCap ?? Infinity;
  return BUSY.map(([name, tasks]) => {
    const running = Math.min(tasks, cap ?? Infinity, left);
    left -= running;
    return { name, tasks, running };
  });
}

export function seatsText({ tasks, running }: Seats): string {
  const waiting = tasks - running;
  if (waiting === 0) return `${running} running`;
  return running === 0 ? `${waiting} waiting` : `${running} running, ${waiting} waiting`;
}

// The limits offered, with the one on now among them when a person wrote another.
export function limits(offered: readonly number[], current: number | null): { name: string; value: number | null }[] {
  const all = [...new Set([...offered, ...(current === null ? [] : [current])])].sort((one, other) => one - other);
  return [...all.map((value) => ({ name: String(value), value })), { name: 'No limit', value: null }];
}
