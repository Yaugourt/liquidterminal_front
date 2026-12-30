"use client";

import { useState } from "react";
import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import { COUNTED_SYMBOLS, useStablecoin, type CountedSymbol, type DailyHistory, type HistoryRange, type StableBlock } from "@/services/stable";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { PEG_DOOR } from "../shared/bits";
import { countText, gapText, plural, RANGE_WORDS, shareText, usdText } from "../shared/format";
import { FoldTable } from "../shared/FoldTable";
import { windowColumns, windowRows } from "../shared/report-tables";
import { reasonText } from "../shared/labels";
import { MIXED_SOURCE, panelOf, SERIES_SOURCE, type StablePanelProps } from "../shared/panel";
import { DeviationPanel } from "../shared/panels/DeviationPanel";
import { GapPanel } from "../shared/panels/GapPanel";
import { DayChangePanel } from "../shared/panels/DayChangePanel";
import { HistoryPanel } from "../shared/panels/HistoryPanel";
import { TradedPanel } from "../shared/panels/TradedPanel";
import { StableHeader, StableShell, type PanelEntry, type PanelRowEntry } from "../shared/StableShell";
import { ReservePanel, YieldPanel } from "../overview/panels";
import { SYMBOL_INK } from "../supply/panels";
import { nextSentence } from "../shared/yield-bits";
import { RESERVE_COIN_FAQ, SUPPLY_COIN_FAQ } from "./faq";
import { CoinReserveStepsPanel, CoinSupplyPanel, CoinTopHoldersPanel, Lead, NoPage, NowPanel, RequirementPanel, RolePanel } from "./panels";
import { openInterestSplit } from "./charts-model";
import { StablecoinReport } from "./StablecoinReport";

const HREF = "/stablecoins/stablecoin";
const WAIT = "Loading";

/** The windows of a daily series as the table under its chart. */
function windowsTable(caption: string, unit: "usd" | "count", name: string, history: DailyHistory | null | undefined) {
  return function renderWindows() {
    return <FoldTable caption={caption} columns={windowColumns(unit)} rows={windowRows(name, history)} rowId={(row) => row.id} />;
  };
}

function Content({ symbol }: { symbol: string }) {
  const [range, setRange] = useState<HistoryRange>("14d");
  const view = usePanelView();
  const tables = view === "tables";
  const hook = useStablecoin(symbol, range);
  const answer = hook.data;
  const d = answer?.kind === "stablecoin" ? answer.stablecoin : null;
  const read = useReadState({ ...hook, data: d });
  const known = COUNTED_SYMBOLS.find((one) => one === symbol) ?? null;

  if (answer && answer.kind !== "stablecoin") {
    const listed = answer.kind === "notCounted" ? answer : null;
    return (
      <>
        <StableHeader href={HREF} />
        <PanelStack>
          <Lead name={listed ? listed.symbol : "No such stablecoin"} symbol={null} identity={null} />
          <NoPage listed={listed} />
        </PanelStack>
      </>
    );
  }

  const isReserve = d ? d.identity.basis === "reserve" : known === "USDC";
  const coin = (d?.identity.symbol ?? known) as CountedSymbol | null;
  const ink = coin ? SYMBOL_INK[coin] : "white";
  // The tiles take several blocks: the oldest reading of the ones they show, stale if one of them is.
  const used = d ? [d.reserve, d.realSupply, d.market, d.spotBalances, d.holders, ...(d.market ? [] : [d.role])].filter((block): block is NonNullable<typeof block> => block !== null) as StableBlock<unknown>[] : [];
  const times = used.flatMap((block) => (block.readAt === null ? [] : [block.readAt]));
  const now: StablePanelProps = { ...panelOf(read, null).state, ...(d ? { status: read.isStale || used.some((block) => block.status === "stale") ? "stale" : "ready", readAt: times.length > 0 ? Math.min(...times) : null, source: MIXED_SOURCE } : null) };
  const worst = d?.deviation?.data ? (d.deviation.data.windows[d.deviation.data.series.range]?.largestCounted ?? null) : null;
  const history = { block: d?.spotBalances ?? null, state: panelOf(read, d?.spotBalances, SERIES_SOURCE).state };
  const people = { block: d?.holders ?? null, state: panelOf(read, d?.holders, SERIES_SOURCE).state };

  const holdersEntry: PanelEntry = {
    block: "holders",
    kind: "mixed",
    size: "medium",
    title: "Holders",
    summary: d?.holders.data?.windows.y1 ? `${countText(d.holders.data.windows.y1.to.value)} addresses` : WAIT,
    node: <HistoryPanel {...people} id="stablecoin-holders" title={tables ? "Holders, by window" : "Holders"} suffix="addresses, by UTC day" choices={[{ id: "coin", label: coin ?? "", history: d?.holders.data ?? null, ink }]} start="coin" startWindow="y1" kind="line" unit="count" measure={(choice) => `Addresses holding ${choice.label}`} table={windowsTable("Number of holders by window", "count", coin ?? "", d?.holders.data)} />,
  };
  const balancesEntry: PanelEntry = {
    block: "spotBalances",
    kind: "mixed",
    size: "medium",
    title: "Spot balances",
    summary: d?.spotBalances.data?.windows.d90 ? `Peak ${usdText(d.spotBalances.data.windows.d90.peak.value)} over 90 days` : WAIT,
    node: <HistoryPanel {...history} id="stablecoin-balances" title={tables ? "Spot balances, by window" : "Spot balances"} choices={[{ id: "coin", label: coin ?? "", history: d?.spotBalances.data ?? null, ink }]} start="coin" startWindow="d90" kind="line" unit="usd" measure={(choice) => `${choice.label} in spot balances`} table={windowsTable("Spot balances by window", "usd", coin ?? "", d?.spotBalances.data)} />,
  };
  // The bars of the open interest stand only when two DEXs or more hold some.
  const roleEntry: PanelEntry = { block: "role", kind: openInterestSplit(d?.role.data) ? "mixed" : "table", size: isReserve ? "medium" : "wide", title: "Role on Hyperliquid", summary: d?.role.data ? `${plural(d.role.data.pairs, "spot pair")}, ${shareText(d.role.data.shareOfSpotVolume)} of the volume` : WAIT, node: <RolePanel {...panelOf(read, d?.role)} /> };

  const closes = d?.deviation ? { ...d.deviation, data: d.deviation.data ? { rows: [d.deviation.data] } : null } : null;
  const span = d?.deviation?.data ? RANGE_WORDS[d.deviation.data.series.range] : WAIT;

  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "now", kind: "figures", title: "Now", summary: WAIT, node: <NowPanel data={d} state={now} /> }] },
    ...(isReserve
      ? ([
          { variant: "full", panels: [{ block: "reserve", key: "steps", kind: "table", size: "wide", title: "Supply, step by step", summary: "Its reserve on HyperEVM", node: <CoinReserveStepsPanel {...panelOf(read, d?.reserve)} /> }] },
          { variant: "halves", panels: [balancesEntry, holdersEntry] },
          // In Charts only: the balances are drawn above. It keeps three drawings there when a single DEX holds open interest.
          ...(view === "charts" ? [{ variant: "full", panels: [{ block: "spotBalances", key: "changes", kind: "chart", size: "wide", title: "Change of spot balances, day by day", summary: "One day's reading less the day before's", node: <DayChangePanel {...history} id="stablecoin-changes" title="Change of spot balances, day by day" choices={[{ id: "coin", label: coin ?? "", measure: `${coin ?? ""} in spot balances`, history: d?.spotBalances.data ?? null, ink }]} /> }] }] : []),
          { variant: "halves", panels: [{ block: "reserve", kind: "table", size: "medium", title: "Where the USDC sits", summary: d?.reserve?.data ? `${shareText(d.reserve.data.treasury.shareOfReserve)} at the treasury` : WAIT, node: <ReservePanel {...panelOf(read, d?.reserve, d?.reserve?.data?.outsideSpot ? MIXED_SOURCE : "hyperliquid")} /> }, roleEntry] },
          { variant: "full", panels: [{ block: "reserveYield", kind: "table", size: "wide", title: "Reserve yield", summary: d?.reserveYield?.data ? `Next payment ${nextSentence(d.reserveYield.data.next, d.reserveYield.readTo)}` : WAIT, node: <YieldPanel {...panelOf(read, d?.reserveYield)} /> }] },
          ...(d?.topHoldersReason ? [{ variant: "full", panels: [{ block: "topHolders", key: "topHoldersReason", kind: "table", title: "Top holders", summary: "Not read", isLine: true, node: <StatusLine title="Top holders: not shown">{`${reasonText(d.topHoldersReason)}. Their number and its history are above.`}</StatusLine> }] }] : []),
        ] as PanelRowEntry[])
      : ([
          { variant: "full", panels: [{ block: "realSupply", kind: "table", size: "wide", title: "Supply, step by step", summary: d?.realSupply?.data ? `${usdText(d.realSupply.data.units)} of real supply` : WAIT, node: <CoinSupplyPanel {...panelOf(read, d?.realSupply)} /> }] },
          { variant: "full", panels: [{ block: "deviation", kind: "mixed", size: "wide", title: "Deviation from $1", summary: worst ? `Largest counted ${gapText(worst.gapBp)}` : WAIT, node: <DeviationPanel {...panelOf(read, closes)} id="stablecoin-deviation" range={range} onRange={setRange} door={PEG_DOOR} height={330} closes /> }] },
          {
            variant: "halves",
            panels: [
              { block: "market", kind: "mixed", size: "medium", title: "Depth against the rule", summary: d?.market?.data ? `${plural(d.market.data.levels.bids + d.market.data.levels.asks, "level")} read` : WAIT, node: <RequirementPanel {...panelOf(read, d?.market)} /> },
              { block: "topHolders", kind: "table", size: "medium", title: "Top holders", summary: d?.topHolders?.data ? `First ${d.topHolders.data.rows.length} rows: ${shareText(d.topHolders.data.rowsShareOfSpotBalances)} of the spot balances` : WAIT, node: <CoinTopHoldersPanel {...panelOf(read, d?.topHolders, SERIES_SOURCE)} /> },
            ],
          },
          { variant: "full", panels: [{ block: "deviation", key: "gaps", kind: "chart", size: "medium", title: "How far from $1 did the closes sit?", summary: span, node: <GapPanel {...panelOf(read, closes)} id="stablecoin-gaps" range={range} onRange={setRange} /> }] },
          { variant: "full", panels: [{ block: "deviation", key: "days", kind: "chart", size: "wide", title: "How much trades each day?", summary: span, node: <TradedPanel {...panelOf(read, closes)} id="stablecoin-days" range={range} onRange={setRange} /> }] },
          { variant: "halves", panels: [balancesEntry, holdersEntry] },
          { variant: "full", panels: [roleEntry] },
        ] as PanelRowEntry[])),
  ];
  return (
    <StableShell
      read={read}
      notReady={hook.notReady}
      isOff={hook.isOff}
      href={HREF}
      subject={known ?? "This stablecoin"}
      rows={rows}
      faq={isReserve ? RESERVE_COIN_FAQ : SUPPLY_COIN_FAQ}
      // What was typed is not printed back until the service has recognised it.
      lead={<Lead name={coin ?? "Stablecoin"} symbol={coin} identity={d?.identity ?? null} />}
      report={(data) => <StablecoinReport data={data} onRetry={read.refetch} />}
    />
  );
}

/** The page of one stablecoin (`?symbol=`), Screen and Report from one read; another range of the chart is another request. */
export function StablecoinPage({ symbol, initialView, initialShow }: { symbol: string; initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content key={symbol} symbol={symbol} />
    </ViewModeProvider>
  );
}
