"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { BarCell } from "@/components/socle/RankBar";
import { countText, pctText, usdText } from "../../shared/labels";
import { BAR_MIN } from "../model";

export interface BucketRow {
  key: string;
  label: string;
  value: number;
  positions: number;
}

/**
 * Buckets as rows with a bar of the share of value (one scale, the largest bucket is full width). A bucket under half a
 * percent of the largest is written, not drawn, and an empty one has no bar: never a bar of one pixel.
 */
export function BucketTable({ caption, head, rows, phone }: { caption: string; head: string; rows: readonly BucketRow[]; phone: boolean }) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const max = Math.max(0, ...rows.map((row) => row.value));
  const columns: DataTableColumn<BucketRow>[] = [
    { id: "bucket", header: head, width: phone ? "minmax(90px,1fr)" : "minmax(96px,1fr)", cell: (row) => row.label },
    ...(phone ? [] : [{ id: "bar", header: "Value, drawn", headerHidden: true, width: "minmax(64px,1.2fr)", cell: (row: BucketRow) => (max > 0 && row.value / max >= BAR_MIN ? <BarCell segments={[{ value: row.value, tone: "native" }]} max={max} /> : null) }]),
    { id: "value", header: "Value", width: phone ? "66px" : "72px", numeric: true, cell: (row) => usdText(row.value) },
    { id: "share", header: "Share", width: phone ? "52px" : "60px", numeric: true, cell: (row) => pctText(total > 0 ? row.value / total : null) },
    { id: "positions", header: "Positions", width: phone ? "60px" : "72px", numeric: true, cell: (row) => countText(row.positions) },
  ];
  return <DataTable caption={caption} columns={columns} rows={rows} rowId={(row) => row.key} rowHeight={32} />;
}
