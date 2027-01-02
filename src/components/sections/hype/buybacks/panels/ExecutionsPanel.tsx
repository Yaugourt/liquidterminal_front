"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { BuybackExecutions, HypeBlock } from "@/services/hype";
import { Fig, Figs, ReadNotes, Val } from "../../shared/bits";
import { FoldTable, type FoldColumn } from "../../shared/FoldTable";
import { countText, dayText, gapText, hypeText, priceText, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import { SIZE_LABEL } from "../../shared/labels";
import type { HypePanelProps } from "../../shared/panel";
import { RowsChart } from "../../shared/RowsChart";
import { Twin, useTwinPart } from "../../shared/Twin";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";

export type ExecutionWindow = BuybackExecutions["windows"][number];
type SizeRow = ExecutionWindow["sizeClasses"][number];
const NO_FILL = "No execution of this size";
export const SIZE_COLUMNS: readonly FoldColumn<SizeRow>[] = [
  { id: "size", header: "Size, HYPE", width: "minmax(0,1fr)", cell: (row) => SIZE_LABEL[row.key] },
  { id: "fills", header: "Executions", width: "auto", numeric: true, cell: (row) => countText(row.fills) },
  { id: "hype", header: "HYPE", width: "auto", numeric: true, cell: (row) => hypeText(row.hype) },
  { id: "share", header: "Of HYPE", width: "auto", numeric: true, phone: true, cell: (row) => shareText(row.shareOfHype) || <NoData reason={NO_FILL} /> },
  { id: "price", header: "Average price", width: "auto", numeric: true, cell: (row) => priceText(row.averagePriceUsd) || <NoData reason={NO_FILL} /> },
];

/** For each size of execution, its part of the count beside its part of the HYPE. */
function SizesChart({ window: w }: { window: ExecutionWindow }) {
  const rows = w.sizeClasses;
  const share = (row: SizeRow) => (w.fills > 0 ? row.fills / w.fills : 0);
  return (
    <RowsChart
      label="Executions of the fund by size: share of the executions and share of the HYPE"
      max={1}
      rowHeight={44}
      rows={rows.map((row) => ({ id: row.key, label: SIZE_LABEL[row.key], sub: "HYPE", bars: [[{ value: share(row), ink: "grey" }], [{ value: row.shareOfHype ?? 0, ink: "violet" }]], values: [shareText(share(row)), shareText(row.shareOfHype) || "0%"] }))}
      tip={(i) => (
        <>
          <TipTitle>{`${SIZE_LABEL[rows[i].key]} HYPE`}</TipTitle>
          <TipLine><TipFigure label="Executions" value={`${countText(rows[i].fills)}, ${shareText(share(rows[i]))}`} /></TipLine>
          <TipLine><TipFigure label="HYPE" value={`${hypeText(rows[i].hype)}, ${shareText(rows[i].shareOfHype) || "0%"}`} /></TipLine>
        </>
      )}
    />
  );
}

export function ExecutionsPanel({ block, state }: { block: HypeBlock<BuybackExecutions> | null; state: HypePanelProps }) {
  const [key, setKey] = useState<ExecutionWindow["key"]>("7d");
  const part = useTwinPart("table");
  const w = block?.data?.windows.find((window) => window.key === key) ?? null;
  const month = block?.data?.windows.find((window) => window.key === "30d");
  // No day of the window was read: its counts of 0 are not counts, so the panel says so and draws none of them.
  const none = w !== null && w.daysRead === 0;
  return (
    <Panel
      id="buybacks-executions"
      title={part === "chart" ? "Does the fund buy in small pieces?" : "Executions"}
      suffix={w ? `${dayText(w.from)} to ${dayText(w.to)}` : undefined}
      {...state}
      status={none ? "empty" : state.status}
      emptyLabel="No day of this window is read yet"
      control={<PanelSegment label="Window" options={[{ value: "7d", label: "7d" }, { value: "30d", label: "30d" }]} value={key} onChange={setKey} />}
      capture={{ filename: "hype-buyback-executions" }}
      figures={
        w ? (
          <Figs>
            <Fig lead label="Executions" value={countText(w.fills)} sub={`${w.daysRead} of ${w.daysExpected} days read`} />
            <Fig label="Median size, HYPE" value={<Val text={hypeText(w.medianSizeHype)} reason="No execution" />} sub={w.largest ? `largest ${hypeText(w.largest.hype)}` : undefined} />
            <Fig label="Median gap" value={<Val text={gapText(w.medianGapMs)} reason="Fewer than two executions" />} sub={w.longestPauseMs === null ? undefined : `longest pause ${gapText(w.longestPauseMs)}`} />
          </Figs>
        ) : null
      }
      legend={<>{part === "chart" && <><Key ink="grey">Share of the executions</Key><Key ink="violet">Share of the HYPE</Key></>}<Key>Purchases only, full UTC days</Key>{key !== "30d" && month && month.daysRead < month.daysExpected && <Key>{`Over 30 days, ${month.daysRead} of ${month.daysExpected} days read`}</Key>}<ReadNotes block={block} /></>}
      skeletonSize={5}
      reserveHeight={200}
    >
      {w && <Twin part={part} chart={<SizesChart window={w} />} table={<FoldTable caption="Executions of the fund by size" columns={SIZE_COLUMNS} rows={w.sizeClasses} rowId={(row) => row.key} />} />}
    </Panel>
  );
}
