"use client";

import { useState } from "react";
import type { ViewMode } from "@/components/socle/view-mode";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import { PanelStack } from "@/components/socle/PanelRow";
import { COUNTED_SYMBOLS, useStablecoin, type CountedSymbol, type HistoryRange, type StableBlock } from "@/services/stable";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { PEG_DOOR } from "../shared/bits";
import { countText, gapText, plural, shareText, usdText } from "../shared/format";
import { reasonText } from "../shared/labels";
import { MIXED_SOURCE, panelOf, SERIES_SOURCE, type StablePanelProps } from "../shared/panel";
import { DeviationPanel } from "../shared/panels/DeviationPanel";
import { HistoryPanel } from "../shared/panels/HistoryPanel";
import { StableHeader, StableShell, type PanelEntry, type PanelRowEntry } from "../shared/StableShell";
import { ReservePanel, YieldPanel } from "../overview/panels";
import { SYMBOL_INK } from "../supply/panels";
import { nextSentence } from "../shared/yield-bits";
import { RESERVE_COIN_FAQ, SUPPLY_COIN_FAQ } from "./faq";
import { CoinReserveStepsPanel, CoinSupplyPanel, CoinTopHoldersPanel, Lead, NoPage, NowPanel, RequirementPanel, RolePanel } from "./panels";
import { StablecoinReport } from "./StablecoinReport";

const HREF = "/stablecoins/stablecoin";
const WAIT = "Loading";

function Content({ symbol }: { symbol: string }) {
  const [range, setRange] = useState<HistoryRange>("14d");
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
kind: "chart",
    title: "Holders",
    summary: d?.holders.data?.windows.y1 ? `${countText(d.holders.data.windows.y1.to.value)} addresses` : WAIT,
    node: <HistoryPanel {...people} id="stablecoin-holders" title="Holders" suffix="addresses, by UTC day" choices={[{ id: "coin", label: coin ?? "", history: d?.holders.data ?? null, ink }]} start="coin" startWindow="y1" kind="line" unit="count" measure={(choice) => `Addresses holding ${choice.label}`} height={260} />,
  };
  const balancesEntry: PanelEntry = {
    block: "spotBalances",
kind: "chart",
    title: "Spot balances",
    summary: d?.spotBalances.data?.windows.d90 ? `Peak ${usdText(d.spotBalances.data.windows.d90.peak.value)} over 90 days` : WAIT,
    node: <HistoryPanel {...history} id="stablecoin-balances" title="Spot balances" choices={[{ id: "coin", label: coin ?? "", history: d?.spotBalances.data ?? null, ink }]} start="coin" startWindow="d90" kind="line" unit="usd" measure={(choice) => `${choice.label} in spot balances`} height={350} />,
  };
  const roleEntry: PanelEntry = { block: "role", kind: "table", size: "wide", title: "Role on Hyperliquid", summary: d?.role.data ? `${plural(d.role.data.pairs, "spot pair")}, ${shareText(d.role.data.shareOfSpotVolume)} of the volume` : WAIT, node: <RolePanel {...panelOf(read, d?.role)} /> };

  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "now", kind: "figures", title: "Now", summary: WAIT, node: <NowPanel data={d} state={now} /> }] },
    ...(isReserve
      ? ([
          { variant: "full", panels: [{ block: "reserve", key: "steps", kind: "table", size: "wide", title: "Supply, step by step", summary: "Its reserve on HyperEVM", node: <CoinReserveStepsPanel {...panelOf(read, d?.reserve)} /> }] },
          {
            variant: "main-side",
            panels: [
              balancesEntry,
              { block: "reserve", kind: "table", size: "medium", title: "Where the USDC sits", summary: d?.reserve?.data ? `${shareText(d.reserve.data.treasury.shareOfReserve)} at the treasury` : WAIT, node: <ReservePanel {...panelOf(read, d?.reserve, d?.reserve?.data?.outsideSpot ? MIXED_SOURCE : "hyperliquid")} /> },
            ],
          },
          {
            variant: "main-side",
            panels: [roleEntry, { block: "reserveYield", kind: "table", size: "medium", title: "Reserve yield", summary: d?.reserveYield?.data ? `Next payment ${nextSentence(d.reserveYield.data.next, d.reserveYield.readTo)}` : WAIT, node: <YieldPanel {...panelOf(read, d?.reserveYield)} /> }],
          },
          { variant: "full", panels: [holdersEntry] },
          ...(d?.topHoldersReason ? [{ variant: "full", panels: [{ block: "topHolders", key: "topHoldersReason", kind: "table", title: "Top holders", summary: "Not read", isLine: true, node: <StatusLine title="Top holders: not shown">{`${reasonText(d.topHoldersReason)}. Their number and its history are above.`}</StatusLine> }] }] : []),
        ] as PanelRowEntry[])
      : ([
          { variant: "full", panels: [{ block: "realSupply", kind: "table", size: "wide", title: "Supply, step by step", summary: d?.realSupply?.data ? `${usdText(d.realSupply.data.units)} of real supply` : WAIT, node: <CoinSupplyPanel {...panelOf(read, d?.realSupply)} /> }] },
          {
            variant: "main-side",
            panels: [
              {
                block: "deviation",
kind: "chart", size: "wide",
                title: "Deviation from $1",
                summary: worst ? `Largest counted ${gapText(worst.gapBp)}` : WAIT,
                node: <DeviationPanel {...panelOf(read, d?.deviation ? { ...d.deviation, data: d.deviation.data ? { rows: [d.deviation.data] } : null } : null)} id="stablecoin-deviation" range={range} onRange={setRange} door={PEG_DOOR} height={330} />,
              },
              { block: "market", kind: "table", size: "medium", title: "Depth against the rule", summary: d?.market?.data ? `${plural(d.market.data.levels.bids + d.market.data.levels.asks, "level")} read` : WAIT, node: <RequirementPanel {...panelOf(read, d?.market)} /> },
            ],
          },
          { variant: "main-side", panels: [balancesEntry, { block: "topHolders", kind: "table", size: "medium", title: "Top holders", summary: d?.topHolders?.data ? `First ${d.topHolders.data.rows.length} rows: ${shareText(d.topHolders.data.rowsShareOfSpotBalances)} of the spot balances` : WAIT, node: <CoinTopHoldersPanel {...panelOf(read, d?.topHolders, SERIES_SOURCE)} /> }] },
          { variant: "full", panels: [holdersEntry] },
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
