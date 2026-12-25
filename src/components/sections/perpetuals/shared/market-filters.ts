import { categoryLabel } from "./labels";

/** The category the backend gives a market it has no category for. */
export const OTHER_CATEGORY = "other";

/** What a table of markets filters on: the name, the HIP-3 DEX (null for a native market) and the category. */
export interface Filterable {
  name: string;
  dex: string | null;
  category: string | null;
}

export type Scope = "all" | "native" | "hip3";

export interface TableFilters {
  scope: Scope;
  /** One HIP-3 DEX, or "" for every one. */
  dex: string;
  /** One category key, or "" for every one. */
  category: string;
  /** What the visitor typed: matched against the name, the DEX and the category, whatever the case. */
  query: string;
}

export const NO_FILTERS: TableFilters = { scope: "all", dex: "", category: "", query: "" };

/** The rows a set of filters keeps. */
export function filterMarkets<T extends Filterable>(rows: readonly T[], filters: TableFilters): T[] {
  const query = filters.query.trim().toLowerCase();
  return rows.filter((row) => {
    if ((filters.scope === "native" && row.dex !== null) || (filters.scope === "hip3" && row.dex === null)) return false;
    if (filters.dex !== "" && row.dex !== filters.dex) return false;
    if (filters.category !== "" && (row.category ?? OTHER_CATEGORY) !== filters.category) return false;
    return query === "" || [row.name, row.dex ?? "", categoryLabel(row.category ?? OTHER_CATEGORY)].some((text) => text.toLowerCase().includes(query));
  });
}

export interface FilterChoice {
  value: string;
  label: string;
  markets: number;
}

/** The DEX and the categories a visitor can pick, each with its number of markets, the largest first. */
export function filterChoices(rows: readonly Filterable[]): { dexes: FilterChoice[]; categories: FilterChoice[] } {
  const count = (keys: readonly string[]): Map<string, number> => keys.reduce((map, key) => map.set(key, (map.get(key) ?? 0) + 1), new Map<string, number>());
  const choices = (counted: Map<string, number>, label: (key: string) => string): FilterChoice[] =>
    [...counted].map(([value, markets]) => ({ value, label: label(value), markets })).sort((a, b) => b.markets - a.markets || a.label.localeCompare(b.label));
  return {
    dexes: choices(count(rows.flatMap((row) => (row.dex === null ? [] : [row.dex]))), (key) => key),
    categories: choices(count(rows.map((row) => row.category ?? OTHER_CATEGORY)), categoryLabel),
  };
}
