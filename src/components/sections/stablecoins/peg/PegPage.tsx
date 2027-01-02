"use client";

import { useState } from "react";
import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { useStablePeg, type HistoryRange } from "@/services/stable";
import { useReadState } from "../../perpetuals/shared/read";
import { PAGE } from "../shared/bits";
import { gapText, plural, RANGE_WORDS, usdText } from "../shared/format";
import { panelOf } from "../shared/panel";
import { DeviationPanel } from "../shared/panels/DeviationPanel";
import { GapPanel } from "../shared/panels/GapPanel";
import { TradedPanel } from "../shared/panels/TradedPanel";
import { StableShell, type PanelRowEntry } from "../shared/StableShell";
import { PEG_FAQ } from "./faq";
import { HOURS_TITLE, HoursPanel } from "./HoursPanel";
import { BookPanel, PairsPanel, PegGlancePanel, TradingPanel } from "./panels";
import { PegReport } from "./PegReport";

const WAIT = "Loading";

function Content() {
  const [range, setRange] = useState<HistoryRange>("14d");
  const hook = useStablePeg(range);
  const read = useReadState(hook);
  const d = read.data;
  const books = d?.books.data?.rows.filter((row) => !row.thin) ?? [];
  const first = d?.deviation.data?.rows[0];
  const worst = first?.windows[first.series.range]?.largestCounted ?? null;
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", kind: "figures", title: "Peg at a glance", summary: WAIT, node: <PegGlancePanel {...panelOf(read, d?.glance)} /> }] },
    { variant: "full", panels: [{ block: "books", kind: "mixed", size: "wide", title: "Pairs now", summary: d ? books.map((row) => `${row.symbol} ${gapText(row.gapBp) || "no mid"}`).join(", ") || "No pair read" : WAIT, node: <PairsPanel {...panelOf(read, d?.books)} /> }] },
    { variant: "full", panels: [{ block: "deviation", kind: "mixed", size: "wide", title: "Deviation from $1", summary: first && worst ? `${first.symbol}: largest ${gapText(worst.gapBp)}` : WAIT, node: <DeviationPanel {...panelOf(read, d?.deviation)} id="peg-deviation" range={range} onRange={setRange} closes /> }] },
    { variant: "full", panels: [{ block: "books", key: "book", kind: "chart", size: "wide", title: "Order book", summary: d ? `${plural(books.length, "book")}, dollar by dollar` : WAIT, node: <BookPanel {...panelOf(read, d?.books)} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "deviation", key: "gaps", kind: "chart", title: "How far from $1 did the hours close?", summary: first ? `${first.symbol}, ${RANGE_WORDS[first.series.range]}` : WAIT, node: <GapPanel {...panelOf(read, d?.deviation)} id="peg-gaps" range={range} onRange={setRange} /> },
        { block: "deviation", key: "days", kind: "chart", title: "How much trades each day?", summary: first ? `${first.symbol}, ${RANGE_WORDS[first.series.range]}` : WAIT, node: <TradedPanel {...panelOf(read, d?.deviation)} id="peg-days" range={range} onRange={setRange} /> },
      ],
    },
    { variant: "full", panels: [{ block: "trading", kind: "table", size: "wide", title: "Trading behind the price", summary: d?.trading.data ? d.trading.data.rows.map((row) => `${row.symbol} ${usdText(row.volume14dUsd)}`).join(", ") : WAIT, node: <TradingPanel {...panelOf(read, d?.trading)} /> }] },
    { variant: "full", panels: [{ block: "deviation", key: "hours", kind: "chart", size: "wide", title: HOURS_TITLE, summary: "By hour of the UTC day, over 90 days", node: <HoursPanel /> }] },
  ];
  return <StableShell read={read} notReady={hook.notReady} isOff={hook.isOff} href={PAGE.peg} subject="The pairs" rows={rows} faq={PEG_FAQ} report={(data) => <PegReport data={data} onRetry={read.refetch} />} />;
}

/** The Peg tab of the Stablecoins section, Screen and Report from one read; another range of the chart is another request. */
export function PegPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
