import type { BuilderCodesNames, BuilderCodesRankedRow } from "@/services/builder-codes";

export interface NameLine {
  id: string;
  label: string;
  count: number;
  /** Part of the window's volume, or null when a row has no share to add. */
  volume: number | null;
}

/** The sum of a share over rows, or null when one of them has none: a partial sum would read as the whole. */
export function sumShares(rows: readonly BuilderCodesRankedRow[], key: "shareOfFees" | "shareOfVolume"): number | null {
  if (rows.some((row) => row[key].value === null)) return null;
  return rows.reduce((sum, row) => sum + (row[key].value ?? 0), 0);
}

/** Where the names of the listed rows come from, with the part of the window's volume behind each kind. */
export function nameLines(names: BuilderCodesNames | null, rows: readonly BuilderCodesRankedRow[]): NameLine[] {
  if (!names) return [];
  const volumeOf = (keep: (row: BuilderCodesRankedRow) => boolean) => sumShares(rows.filter(keep), "shareOfVolume");
  const list: NameLine[] = [
    { id: "code", label: "Registered code", count: names.withCode, volume: volumeOf((row) => row.name.text !== null) },
    { id: "none", label: "Address only", count: names.withoutCode, volume: volumeOf((row) => row.name.text === null && !row.name.withheld) },
  ];
  return names.withheld > 0 ? [...list, { id: "withheld", label: "Code not shown", count: names.withheld, volume: volumeOf((row) => row.name.withheld) }] : list;
}
