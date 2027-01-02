import type { BuilderCodesNames, BuilderCodesRankedRow } from "@/services/builder-codes";

export interface NameLine {
  id: string;
  label: string;
  count: number;
  /** Part of the window's volume, or null when a row has no share to add. */
  volume: number | null;
  /** Why there is none: the reason of the first row without a share. */
  reason: string | null;
}

/** The sum of a share over rows, or null when one of them has none: a partial sum would read as the whole. */
export function sumShares(rows: readonly BuilderCodesRankedRow[], key: "shareOfFees" | "shareOfVolume"): number | null {
  if (rows.some((row) => row[key].value === null)) return null;
  return rows.reduce((sum, row) => sum + (row[key].value ?? 0), 0);
}

/** Where the names of the listed rows come from, with the part of the window's volume behind each kind. */
export function nameLines(names: BuilderCodesNames | null, rows: readonly BuilderCodesRankedRow[]): NameLine[] {
  if (!names) return [];
  const volumeOf = (keep: (row: BuilderCodesRankedRow) => boolean) => {
    const kept = rows.filter(keep);
    return { volume: sumShares(kept, "shareOfVolume"), reason: kept.find((row) => row.shareOfVolume.value === null)?.shareOfVolume.reason ?? null };
  };
  const list: NameLine[] = [
    { id: "code", label: "Registered code", count: names.withCode, ...volumeOf((row) => row.name.text !== null) },
    { id: "none", label: "Address only", count: names.withoutCode, ...volumeOf((row) => row.name.text === null && !row.name.withheld) },
  ];
  return names.withheld > 0 ? [...list, { id: "withheld", label: "Code not shown", count: names.withheld, ...volumeOf((row) => row.name.withheld) }] : list;
}

/** A builder the chart of users against volume can place: a log scale has no zero. */
export type PlacedBuilder = BuilderCodesRankedRow & { perUser: number };

export interface BuilderReach {
  rows: PlacedBuilder[];
  /** Listed builders with no user or no volume, left out of the drawing. */
  left: number;
  medianPerUser: number;
  /** The builder with the most volume for each of its users. */
  top: PlacedBuilder;
  /** The half of the builders with the fewest users: how many, the most users one of them has, their part of the listed volume and fees. */
  small: { count: number; upTo: number; volume: number; fees: number | null };
}

/**
 * Does the volume of the builders come from many users or from a few large ones? Read on the listed rows only: users are
 * each builder's own, so they are compared and never added up. Null under five builders, where the table says it better.
 */
export function builderReach(rows: readonly BuilderCodesRankedRow[]): BuilderReach | null {
  const placed = rows.filter((row) => row.users > 0 && row.volume > 0).map((row) => ({ ...row, perUser: row.volume / row.users }));
  if (placed.length < 5) return null;
  const byRate = [...placed].sort((a, b) => b.perUser - a.perUser);
  const middle = byRate.length >> 1;
  const small = [...placed].sort((a, b) => a.users - b.users || a.volume - b.volume).slice(0, middle);
  const sum = (list: readonly BuilderCodesRankedRow[], key: "volume" | "builderFees") => list.reduce((total, row) => total + row[key], 0);
  const fees = sum(placed, "builderFees");
  return {
    rows: placed,
    left: rows.length - placed.length,
    medianPerUser: byRate.length % 2 === 1 ? byRate[middle].perUser : (byRate[middle - 1].perUser + byRate[middle].perUser) / 2,
    top: byRate[0],
    small: { count: small.length, upTo: small[small.length - 1].users, volume: sum(small, "volume") / sum(placed, "volume"), fees: fees > 0 ? sum(small, "builderFees") / fees : null },
  };
}
