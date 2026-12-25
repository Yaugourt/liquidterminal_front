"use client";

import { useMemo, type ReactNode } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";

/** A table on paper that keeps the columns its box can hold: a narrow sheet folds them, it never scrolls sideways. */
export function FitTable<T>({ caption, columns, rows, rowId }: { caption: string; columns: ReadonlyArray<FitColumn<T>>; rows: readonly T[]; rowId: (row: T) => string }) {
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const fitted = useMemo(() => fitColumns(columns, boxWidth), [columns, boxWidth]);
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption={caption} rowHeight={32} columns={fitted} rows={rows} rowId={rowId} />
    </div>
  );
}

export interface Line {
  id: string;
  label: string;
  value: ReactNode;
}

const LINE_COLUMNS = (head: string): DataTableColumn<Line>[] => [
  { id: "what", header: head, width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "value", header: "Value", width: "minmax(72px,auto)", numeric: true, cell: (row) => row.value },
];

/** A short two-column table of labelled figures. */
export function LinesTable({ caption, head, rows }: { caption: string; head: string; rows: readonly Line[] }) {
  return <DataTable caption={caption} columns={LINE_COLUMNS(head)} rows={rows} rowId={(row) => row.id} rowHeight={30} />;
}
