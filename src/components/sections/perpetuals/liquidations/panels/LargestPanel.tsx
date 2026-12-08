"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { MarketName } from "@/components/socle/DexTag";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatMarketPrice, formatPct, formatShare, formatUsdFigure, truncateAddress } from "@/lib/formatters/numberFormatting";
import type { LiquidationTop, PerpsLiquidations } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { largestTotals, periodWords, type LargestFacts } from "../model";
import { useLiquidationsPanel } from "../useLiquidationsPanel";
import type { LiquidationsRead } from "../useLiquidationsRead";

const pick = (answer: PerpsLiquidations) => answer.top;
const isEmpty = (data: LiquidationTop) => data.rows.length === 0;

type SideFilter = "all" | "Long" | "Short";
const SIDES = [
  { value: "all", label: "All" },
  { value: "Long", label: "Longs" },
  { value: "Short", label: "Shorts" },
] as const;

/** Where a wallet's own page is today: the wallet tracker, which opens any address. */
const walletHref = (address: string) => `/market/tracker/wallet/${encodeURIComponent(address)}`;

/** The wallet liquidated: the shortened address (the full one in its title) and the door to its page in the tracker. */
function Wallet({ address }: { address: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span title={address} className="mono text-text-secondary">
        {truncateAddress(address)}
      </span>
      <Link href={walletHref(address)} aria-label={`Open ${truncateAddress(address)} in the wallet tracker`} className="focus-ring inline-flex h-6 items-center rounded-control border border-border-subtle px-2 text-[12px] leading-4 text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary">
        Tracker
      </Link>
    </span>
  );
}

const sideCell = (row: LargestFacts) => (row.side === null ? null : <span className={row.side === "Long" ? "text-down" : "text-up"}>{row.side}</span>);

/**
 * The largest liquidations of the window, from our own table: size, side, time, fill price against the mark
 * price, how it was closed, and the wallet with its door to the wallet tracker. A long liquidated is a forced
 * sale (down colour), a short liquidated a forced purchase (up colour).
 */
export function LargestPanel({ read }: { read: LiquidationsRead }) {
  const state = useLiquidationsPanel(read, pick, { isEmpty });
  const [side, setSide] = useState<SideFilter>("all");
  const block = read.data?.top.data ?? null;
  const windowUsd = read.data?.totals.data?.volumeUsd ?? null;
  const facts = useMemo(() => (block ? largestTotals(block, windowUsd) : null), [block, windowUsd]);
  const rows = useMemo(() => (facts ? facts.rows.filter((row) => side === "all" || row.side === side) : []), [facts, side]);
  const max = Math.max(1, ...rows.map((row) => row.usd));
  const columns = useMemo<DataTableColumn<LargestFacts>[]>(
    () => [
      { id: "market", header: "Market", width: "minmax(88px,.7fr)", sortValue: (row) => marketText(row.market), cell: (row) => <MarketName id={row.market} href={marketHref(row.market)} /> },
      { id: "bar", header: "", width: "minmax(48px,2fr)", cell: (row) => <BarCell segments={[{ value: row.usd, tone: row.side === "Long" ? "down" : row.side === "Short" ? "up" : "muted" }]} max={max} /> },
      { id: "size", header: "Size", width: "auto", numeric: true, sortValue: (row) => row.usd, cell: (row) => formatUsdFigure(row.usd) },
      { id: "side", header: "Side", width: "auto", sortValue: (row) => row.side, cell: sideCell },
      { id: "time", header: "Time · UTC", width: "auto", sortValue: (row) => row.timeMs, firstDirection: "desc", cell: (row) => `${formatUtcDay(row.timeMs)} ${formatUtcClock(row.timeMs)}` },
      { id: "fill", captureHide: true, header: "Fill price", width: "auto", numeric: true, sortValue: (row) => row.fillPx, cell: (row) => formatMarketPrice(row.fillPx) },
      { id: "vsMark", captureHide: true, header: "vs mark", width: "auto", numeric: true, sortValue: (row) => row.vsMark, cell: (row) => (row.vsMark === null ? null : formatPct(row.vsMark, { signed: true, decimals: 2 })) },
      { id: "method", captureHide: true, header: "Method", width: "auto", sortValue: (row) => row.method, cell: (row) => row.method },
      { id: "wallet", captureHide: true, header: "Wallet", width: "auto", cell: (row) => <Wallet address={row.user} /> },
    ],
    [max]
  );
  const lead = facts?.rows[0];
  const listed = facts ? facts.rows.length : 0;

  return (
    <Panel
      id="perps-liquidations-largest"
      title="Largest liquidations"
      suffix={block ? `top ${formatCount(block.limit)}, ${read.period}` : undefined}
      emptyLabel="Nothing was liquidated in this window"
      control={<PanelSegment label="Side" options={SIDES} value={side} onChange={setSide} />}
      capture={{
        filename: "largest-liquidations",
        claim: lead ? `The largest liquidation of ${periodWords(read.period)} was ${formatUsdFigure(lead.usd)} on ${marketText(lead.market)}.` : undefined,
      }}
      figures={
        facts && (
          <Figures>
            <Figure label={`The ${formatCount(listed)} largest`} value={formatUsdFigure(facts.sumUsd)} sub={facts.shareOfWindow === null ? undefined : `${formatShare(facts.shareOfWindow, 1, { decimals: 1 })} of the window`} />
            <Figure label="Longs" value={formatCount(facts.longs)} sub={`of ${formatCount(listed)}`} size="sm" tone="down" />
            <Figure label="Shorts" value={formatCount(facts.shorts)} sub={`of ${formatCount(listed)}`} size="sm" tone="up" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Longs liquidated", tone: "down" }, { label: "Shorts liquidated", tone: "up" }, { label: "vs mark: fill price over mark price" }]} />}
      skeletonSize={10}
      reserveHeight={560}
      {...state}
    >
      {facts && (
        <DataTable
          caption="The largest liquidations of the window"
          columns={columns}
          rows={rows}
          rowId={(row) => `${row.timeMs}:${row.user}:${row.market}:${row.usd}`}
          rowHeight={32}
          defaultSort={{ column: "size", direction: "desc" }}
          emptyLabel="No liquidation on this side"
        />
      )}
    </Panel>
  );
}
