import type { DataTableColumn } from "@/components/socle/DataTable";

/** The gap between two columns of a `DataTable` (its `gap-x-3`). */
export const COLUMN_GAP = 12;

/** A column that knows how much room it needs and when it gives way. */
export interface FitColumn<T> extends DataTableColumn<T> {
  /** The px the column needs: its heading with the sort mark, or its widest cell, whichever is wider. */
  need: number;
  /** 0: never folded. Otherwise the order of folding when the table is too wide for its box: the highest number goes first. */
  fold: number;
}

/**
 * The columns of a table that fit a box `width` px wide: the table never scrolls sideways on a desktop width, so the
 * least important column is folded until the rest fit. The page keeps what a folded column said somewhere else (the
 * row's tip, another panel, the Report). A width of 0 (the box is not measured yet) keeps every column.
 * To move into the kit: a `DataTable` that folds its own columns.
 */
export function fitColumns<T>(columns: readonly FitColumn<T>[], width: number): FitColumn<T>[] {
  if (width === 0) return [...columns];
  const kept = [...columns];
  const needed = () => kept.reduce((sum, column) => sum + column.need, 0) + COLUMN_GAP * (kept.length - 1);
  while (needed() > width) {
    const next = kept.reduce<FitColumn<T> | null>((worst, column) => (column.fold > (worst?.fold ?? 0) ? column : worst), null);
    if (next === null) break;
    kept.splice(kept.indexOf(next), 1);
  }
  return kept;
}

/** A column's grid track: at least `need` px, then the room it is given (`fill` takes what the others leave). */
export const track = (need: number, fill = false) => `minmax(${need}px,${fill ? "1fr" : "auto"})`;
