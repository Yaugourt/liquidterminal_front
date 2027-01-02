"use client";

import { useState } from "react";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import { INCOME_ORIGINS, type HypeBlock, type OriginMeta, type RevenueQuarters } from "@/services/hype";
import { BarChart } from "../../shared/BarChart";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { dayText, dayYearText, shareText, usdText } from "../../shared/format";
import { OriginLegend, originsNotRead, originStack } from "../../shared/income";
import { Key } from "../../shared/ink";
import { ORIGIN_LABEL } from "../../shared/labels";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { feesStart, feesStartIn, knownQuarters, quarterLacks, quarterText, type Quarter } from "../model";

export function QuartersPanel({ block, origins, state }: { block: HypeBlock<RevenueQuarters> | null; origins: readonly OriginMeta[]; state: HypePanelProps }) {
  const [measure, setMeasure] = useState<"share" | "usd">("share");
  const data = block?.data;
  const start = feesStart(origins);
  const quarters = data ? knownQuarters(data.quarters, start) : [];
  const last = quarters.at(-1);
  const before = quarters.at(-2);
  const share = measure === "share";
  const notRead = originsNotRead(origins);
  // The quarter the fees start in has all its auctions and part of its fees: neither its amount nor its shares are those of a quarter. A share of the running one is a share all the same.
  const isPart = (q: Quarter) => feesStartIn(q, start) || (!share && !q.whole);
  const parts = quarters.filter(isPart);
  const subOf = (q: Quarter) => (q.reserveUsd > 0 ? `${usdText(q.totalExcludingReserveUsd)} without the reserve yield` : (quarterLacks(q, notRead)?.short ?? (!q.whole ? `to ${dayText(q.to)}` : feesStartIn(q, start) ? `fees from ${dayYearText(start ?? q.from)}` : "full quarter")));
  return (
    <Panel
      id="revenue-quarters"
      title="Where does the income come from?"
      suffix="by quarter"
      {...state}
      control={<PanelSegment label="Measure" options={[{ value: "share", label: "Share" }, { value: "usd", label: "Amount" }]} value={measure} onChange={setMeasure} />}
      capture={{ filename: "hype-income-by-quarter" }}
      figures={
        last ? (
          <Figs>
            <Fig lead label={last.whole ? quarterText(last.quarter) : `${quarterText(last.quarter)} so far`} value={usdText(last.totalUsd)} sub={subOf(last)} />
            {before && <Fig label={quarterText(before.quarter)} value={usdText(before.totalUsd)} sub={subOf(before)} />}
          </Figs>
        ) : null
      }
      legend={
        <>
          <OriginLegend days={quarters.map((q) => ({ day: q.from, byOrigin: q.byOrigin, missing: [], totalUsd: q.totalUsd, totalExcludingReserveUsd: q.totalExcludingReserveUsd }))} notRead={notRead} />
          {last && !last.whole && share && <Key>{`${quarterText(last.quarter)} to ${dayText(last.to)}`}</Key>}
          {parts.length > 0 && <Key>{`Drawn lighter, not a full quarter: ${parts.map((q) => `${quarterText(q.quarter)} (${feesStartIn(q, start) ? `fees from ${dayYearText(start ?? q.from)}` : `to ${dayText(q.to)}`})`).join(", ")}`}</Key>}
          <ReadNotes block={block} income />
        </>
      }
      skeleton="block"
      reserveHeight={230}
    >
      {data && (
        <RowFill height={230}>
          {(height) => (
            <BarChart
              slots={quarters.map((q) => ({ key: q.quarter, mark: quarterText(q.quarter, true), running: isPart(q), stacks: [originStack(q.byOrigin).map((part) => (share ? { ...part, value: q.totalUsd > 0 ? part.value / q.totalUsd : 0 } : part))] }))}
              label={share ? "Share of each origin in the income of each quarter" : "Income of each quarter by origin, in dollars"}
              axisText={share ? (v) => `${Math.round(v * 100)}%` : formatUsdAxis}
              totalText={usdText}
              top={share ? 1 : undefined}
              height={height}
              tip={(i) => {
                const q = quarters[i];
                return (
                  <>
                    <TipTitle>{quarterText(q.quarter)}{q.whole ? "" : `, ${dayText(q.from)} to ${dayText(q.to)}`}</TipTitle>
                    <TipLine><TipFigure label="Total" value={usdText(q.totalUsd)} /></TipLine>
                    {feesStartIn(q, start) && <TipLine>{`Fees known from ${dayYearText(start ?? q.from)}`}</TipLine>}
                    {INCOME_ORIGINS.filter((origin) => (q.byOrigin[origin] ?? 0) > 0).map((origin) => (
                      <TipLine key={origin}><TipFigure label={ORIGIN_LABEL[origin]} value={`${usdText(q.byOrigin[origin])}, ${shareText((q.byOrigin[origin] ?? 0) / q.totalUsd)}`} /></TipLine>
                    ))}
                  </>
                );
              }}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
