"use client";

import type { DoorTarget } from "@/components/socle/DoorLink";
import { Panel } from "@/components/socle/Panel";
import type { DailyHistory, HistoryWindowId } from "@/services/stable";
import { ReadNotes } from "../bits";
import { FoldTable } from "../FoldTable";
import { Key } from "../ink";
import type { PanelOf } from "../panel";
import { windowColumns, windowRows, type WindowRow } from "../report-tables";

interface WindowsPanelProps {
  block: PanelOf<unknown>["block"];
  state: PanelOf<unknown>["state"];
  id: string;
  title: string;
  unit: "usd" | "count";
  series: ReadonlyArray<{ name: string; history: DailyHistory | null | undefined }>;
  windows?: readonly HistoryWindowId[];
  /** What the values are, in the legend. */
  measure: string;
  door?: DoorTarget;
}

/** Daily series of the API, one row a window: the table of the Report, on screen. */
export function WindowsPanel({ block, state, id, title, unit, series, windows, measure, door }: WindowsPanelProps) {
  const rows: WindowRow[] = series.flatMap((one) => windowRows(one.name, one.history, windows));
  return (
    <Panel
      id={id}
      title={title}
      {...state}
      status={block?.data && rows.length === 0 ? "empty" : state.status}
      emptyLabel="Fewer than two readings"
      skeletonSize={8}
      legend={
        rows.length > 0 && (
          <>
            <Key>{measure}</Key>
            <Key>One value a UTC day; the peak is the highest day</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={door}
    >
      {rows.length > 0 && <FoldTable caption={title} columns={windowColumns(unit)} rows={rows} rowId={(row) => row.id} />}
    </Panel>
  );
}
