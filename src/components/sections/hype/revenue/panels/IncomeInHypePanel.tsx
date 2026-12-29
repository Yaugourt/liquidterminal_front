"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { HypeBlock, RevenueDaily } from "@/services/hype";
import { Fig, Figs, hypeDoor, ReadNotes, Val } from "../../shared/bits";
import { dayYearText, hypeText, plural, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { heldTop, hypeRange, incomeHypeSummary, incomeInHype, type HypeRange } from "../model";
import { IncomeHypeChart } from "./IncomeHypeChart";

const RANGES: ReadonlyArray<{ value: HypeRange; label: string }> = [
  { value: "90d", label: "90d" },
  { value: "52w", label: "52w" },
  { value: "all", label: "All" },
];

/** How much HYPE does a day of income buy? The daily income over the close of its day, two fields the page already reads. */
export function IncomeInHypePanel({ block, state }: { block: HypeBlock<RevenueDaily> | null; state: HypePanelProps }) {
  const [range, setRange] = useState<HypeRange>("all");
  const data = block?.data;
  const all = data ? incomeInHype(data) : [];
  const rows = hypeRange(all, range);
  const s = incomeHypeSummary(all, rows);
  const held = heldTop(rows.flatMap((row) => row.hype ?? []));
  return (
    <Panel
      id="revenue-in-hype"
      title="Income in HYPE"
      suffix="a day of income, at the close of its day"
      {...state}
      status={data && !s ? "empty" : state.status}
      emptyLabel="No day has both its whole income and a close"
      controlWraps
      control={<PanelSegment label="Range" options={RANGES} value={range} onChange={setRange} />}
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
            <Key ink="blue">Median of the last 30 days</Key>
            <Key ink="grey">Each UTC day</Key>
            {held && <Key>{`${plural(held.held, "day")} above the scale: open marks on the top edge`}</Key>}
            {s.notKnown > 0 && <Key>{`${plural(s.notKnown, "day")} without a full income or a close: left empty`}</Key>}
            {s.estimatedShare !== null && <Key>{`${shareText(s.estimatedShare)} of this income is estimated`}</Key>}
            <Key>Without the reserve payments</Key>
            <Key>When HYPE costs more, the same income buys less</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      door={hypeDoor("Buybacks")}
      skeleton="block"
      reserveHeight={260}
    >
      {s && <IncomeHypeChart rows={rows} cap={held?.cap} height={260} />}
    </Panel>
  );
}
