"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { HypeBlock, RevenueDaily } from "@/services/hype";
import { Fig, Figs, hypeDoor, ReadNotes, Val } from "../../shared/bits";
import { FoldTable } from "../../shared/FoldTable";
import { dayYearText, hypeText, plural, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { Twin, useTwinPart } from "../../shared/Twin";
import { HYPE_COLUMNS } from "../columns";
import { heldTop, hypeRange, incomeHypeQuarters, incomeHypeSummary, incomeInHype, type HypeRange } from "../model";
import { whyNoIncomeInHype } from "../trends";
import { IncomeHypeChart } from "./IncomeHypeChart";

const RANGES: ReadonlyArray<{ value: HypeRange; label: string }> = [
  { value: "90d", label: "90d" },
  { value: "52w", label: "52w" },
  { value: "all", label: "All" },
];

/** How much HYPE does a day of income buy? The daily income over the close of its day, two fields the page already reads. In Tables, the median day of each quarter. */
export function IncomeInHypePanel({ block, state }: { block: HypeBlock<RevenueDaily> | null; state: HypePanelProps }) {
  const part = useTwinPart("chart");
  const chart = part === "chart";
  const [range, setRange] = useState<HypeRange>("all");
  const data = block?.data;
  const all = data ? incomeInHype(data) : [];
  // The range is a control of the chart: the table holds every quarter, and its figures are those of every day.
  const rows = chart ? hypeRange(all, range) : all;
  const s = incomeHypeSummary(all, rows);
  const held = heldTop(rows.flatMap((row) => row.hype ?? []));
  return (
    <Panel
      id="revenue-in-hype"
      title={chart ? "How much HYPE does a day of income buy?" : "Income in HYPE by quarter"}
      suffix={chart ? "at its close" : "the median day"}
      {...state}
      status={data && !s ? "empty" : state.status}
      emptyLabel={data && !s ? whyNoIncomeInHype(data) : undefined}
      controlWraps
      control={chart ? <PanelSegment label="Range" options={RANGES} value={range} onChange={setRange} /> : undefined}
      capture={{ filename: "hype-income-in-hype" }}
      figures={
        s ? (
          <Figs>
            <Fig lead label="Median day, last 30 days" value={`${hypeText(s.last.median)} HYPE`} sub={`to ${dayYearText(s.last.to)}`} />
            <Fig label="A year before" value={<Val text={hypeText(s.yearBefore?.median)} reason="Less than a year of days is known" />} sub={s.yearBefore && `to ${dayYearText(s.yearBefore.to)}`} />
            <Fig label="Highest day" value={hypeText(s.highest.hype)} sub={dayYearText(s.highest.day)} />
            <Fig label="Lowest day" value={hypeText(s.lowest.hype)} sub={dayYearText(s.lowest.day)} />
          </Figs>
        ) : null
      }
      legend={
        s && (
          <>
            {chart && <Key ink="blue">Median of the last 30 days</Key>}
            {chart && <Key ink="grey">Each UTC day</Key>}
            {chart && held && <Key>{`${plural(held.held, "day")} above the scale: open marks on the top edge`}</Key>}
            {s.notKnown > 0 && <Key>{`${plural(s.notKnown, "day")} without a full income or a close: left empty`}</Key>}
            {s.estimatedShare !== null && <Key>{`${shareText(s.estimatedShare)} of this income is estimated`}</Key>}
            <Key>Without the reserve payments</Key>
            <Key>When HYPE costs more, the same income buys less</Key>
            <ReadNotes block={block} income />
          </>
        )
      }
      door={hypeDoor("Buybacks")}
      skeleton="block"
      reserveHeight={260}
    >
      {s && (
        <Twin
          part={part}
          chart={<RowFill height={260}>{(height) => <IncomeHypeChart rows={rows} cap={held?.cap} height={height} />}</RowFill>}
          table={<FoldTable caption="The median day of each quarter, in HYPE and in dollars" columns={HYPE_COLUMNS} rows={incomeHypeQuarters(all).reverse()} rowId={(row) => row.quarter} />}
        />
      )}
    </Panel>
  );
}
