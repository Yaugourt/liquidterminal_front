export type SortDir = "asc" | "desc";

/** One way to order a list: its word, the value it sorts on, the way it starts and the words of the two ways. */
export interface SortChoice<T> {
  label: string;
  value: (row: T) => number | string | null;
  dir: SortDir;
  words: Record<SortDir, string>;
}

/** Rows by one value; a row without it stays at the end whatever the way, and equal ones keep the order given. */
export function sortBy<T>(rows: readonly T[], value: (row: T) => number | string | null, dir: SortDir): T[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return (typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y)) * sign;
  });
}
