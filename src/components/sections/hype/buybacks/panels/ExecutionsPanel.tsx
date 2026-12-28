"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { BuybackExecutions, HypeBlock } from "@/services/hype";
import { Fig, Figs, ReadNotes, Val } from "../../shared/bits";
import { FoldTable, type FoldColumn } from "../../shared/FoldTable";
import { countText, dayText, gapText, hypeText, priceText, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import { SIZE_LABEL } from "../../shared/labels";
import type { HypePanelProps } from "../../shared/panel";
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

export function ExecutionsPanel({ block, state }: { block: HypeBlock<BuybackExecutions> | null; state: HypePanelProps }) {
  const [key, setKey] = useState<ExecutionWindow["key"]>("7d");
  const w = block?.data?.windows.find((window) => window.key === key) ?? null;
  const month = block?.data?.windows.find((window) => window.key === "30d");
  // No day of the window was read: its counts of 0 are not counts, so the panel says so and draws none of them.
  const none = w !== null && w.daysRead === 0;
  return (
    <Panel
      id="buybacks-executions"
      title="Executions"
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
      legend={<><Key>Purchases only, full UTC days</Key>{key !== "30d" && month && month.daysRead < month.daysExpected && <Key>{`Over 30 days, ${month.daysRead} of ${month.daysExpected} days read`}</Key>}<ReadNotes block={block} /></>}
      skeletonSize={5}
      reserveHeight={200}
    >
      {w && <FoldTable caption="Executions of the fund by size" columns={SIZE_COLUMNS} rows={w.sizeClasses} rowId={(row) => row.key} />}
    </Panel>
  );
}
