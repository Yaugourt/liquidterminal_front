"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { HypeBlock, OriginMeta, RevenueDaily } from "@/services/hype";
import { Fig, Figs, hypeDoor, ReadNotes, Val } from "../../shared/bits";
import { dayText, dayYearText, plural, usdText } from "../../shared/format";
import { IncomeBars, OriginLegend, originsNotRead } from "../../shared/income";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { dailyRows, feesStart, type DailyRange } from "../model";
import { noWholeDayText } from "../trends";

const RANGES: ReadonlyArray<{ value: DailyRange; label: string }> = [
  { value: "30d", label: "30d" },
  { value: "90d", label: "90d" },
  { value: "52w", label: "52w" },
  { value: "all", label: "All" },
];

export function DailyPanel({ block, origins, state }: { block: HypeBlock<RevenueDaily> | null; origins: readonly OriginMeta[]; state: HypePanelProps }) {
  const [range, setRange] = useState<DailyRange>("30d");
  const data = block?.data;
  const start = feesStart(origins);
  const rows = data ? dailyRows(data, range, start) : [];
  const notRead = originsNotRead(origins);
  const stats = data?.stats.find((row) => row.key === range) ?? null;
  const reserve = rows.some((row) => (row.byOrigin.reserve ?? 0) > 0);
  const none = (data && noWholeDayText(data)) ?? "No day of this range has all its origins";
  const dated = (day: string) => (range === "30d" || range === "90d" ? dayText(day) : dayYearText(day));
  return (
    <Panel
      id="revenue-daily"
      title="How much does Hyperliquid earn a day?"
      suffix="by origin, UTC"
      {...state}
      controlWraps
      control={<PanelSegment label="Range" options={RANGES} value={range} onChange={setRange} />}
      capture={{ filename: "hype-income-by-origin" }}
      figures={
        stats ? (
          <Figs>
            <Fig lead label={reserve ? "Average day, without the reserve payments" : "Average day"} value={<Val text={usdText(stats.meanExcludingReserveUsd)} reason={none} />} sub={reserve && stats.meanUsd !== null ? `${usdText(stats.meanUsd)} with them` : plural(stats.completeDays, "complete day")} />
            <Fig label="Median day" value={<Val text={usdText(stats.medianExcludingReserveUsd)} reason={none} />} sub={plural(stats.completeDays, "complete day")} />
            <Fig label="Lowest day" value={<Val text={usdText(stats.lowestExcludingReserve?.usd)} reason={none} />} sub={stats.lowestExcludingReserve && dated(stats.lowestExcludingReserve.day)} />
            <Fig label="Highest day" value={<Val text={usdText(stats.highestExcludingReserve?.usd)} reason={none} />} sub={stats.highestExcludingReserve && dated(stats.highestExcludingReserve.day)} />
          </Figs>
        ) : null
      }
      legend={
        <>
          <OriginLegend days={rows} notRead={notRead} />
          {reserve && <Key>Median, lowest and highest: without the reserve payments</Key>}
          {range === "all" && start && <Key>{`Fees are known from ${dayYearText(start)}`}</Key>}
          <ReadNotes block={block} income />
        </>
      }
      door={hypeDoor("Buybacks")}
      skeleton="block"
      reserveHeight={260}
    >
      {data && <RowFill height={260}>{(height) => <IncomeBars days={rows} notRead={notRead} label="Protocol income per UTC day, by origin, in dollars" height={height} />}</RowFill>}
    </Panel>
  );
}
