"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LeaderboardBy, LeaderboardData, LeaderboardRow, LeaderboardWindow, PerpsPositioningLeaderboard } from "@/services/perps";
import { doorToTab } from "../../shared/labels";
import { resultCell } from "../../shared/cells";
import { NoData } from "../../shared/checkup/NoData";
import { CohortTag, RankedWallet } from "../cells";
import { DEFAULT_RANKING, RANKING_BYS, RANKING_PAGE_SIZE, RANKING_WINDOWS, rankingByWords, rankingFigures, rankingWindowWords } from "../model";
import { RANKING_SOURCES, type RankingRead } from "../usePositioningPanel";
import { useMinWidth } from "../../shared/useMinWidth";
import { useBlockPanel } from "../../shared/useBlockPanel";

/** The window and the ranking the leaderboard shows: owned by the page, which hands the same read to the Report. */
export interface RankingSelection {
  window: LeaderboardWindow;
  by: LeaderboardBy;
}

export const DEFAULT_SELECTION: RankingSelection = DEFAULT_RANKING;

export type LeaderboardRead = RankingRead<PerpsPositioningLeaderboard>;

const pick = (answer: PerpsPositioningLeaderboard) => answer.ranking;
const isEmpty = (data: LeaderboardData) => data.rows.length === 0;

/**
 * The first 100 addresses of the traders' ranking over 7 days, 30 days or all time, by volume or by result, with
 * the wallets that are in the cohort marked. It is a ranking of all the traders the provider ranks, not of the
 * cohort. It has its own read and its own states: the ranking is computed while someone watches, so a first visit
 * answers "Preparing the ranking" and the rest of the page never waits for it.
 */
export function LeaderboardPanel({ read, selection, onSelect }: { read: LeaderboardRead; selection: RankingSelection; onSelect: (change: Partial<RankingSelection>) => void }) {
  const base = useBlockPanel(read, pick, { expected: RANKING_SOURCES, isEmpty });
  const state = read.notReady ? { ...base, status: "empty" as const, emptyLabel: "Preparing the ranking" } : base;
  const data = read.data?.ranking.data ?? null;
  const figures = useMemo(() => (data ? rankingFigures(data) : null), [data]);
  const desk = useMinWidth(1280);
  // On a phone every column is kept: the table folds what it cannot show into each row.
  const phone = !useMinWidth(761);
  const columns = useMemo<DataTableColumn<LeaderboardRow>[]>(() => {
    const max = Math.max(1, ...(data?.rows ?? []).map((row) => row.volumeUsd));
    const all: DataTableColumn<LeaderboardRow>[] = [
      { id: "rank", header: "#", width: "40px", numeric: true, sortValue: (row) => row.rank, firstDirection: "asc", cell: (row) => formatCount(row.rank) },
      { id: "wallet", header: "Wallet", width: "max-content", sortValue: (row) => row.address, cell: (row) => <RankedWallet address={row.address} inCohort={row.inCohort} /> },
      { id: "cohort", header: "Top traders cohort", width: "auto", foldOnly: true, blankWhenAbsent: true, cell: (row) => (row.inCohort === true ? <CohortTag /> : row.inCohort === false ? "No" : null) },
      { id: "volume", header: "Volume", width: "auto", numeric: true, sortValue: (row) => row.volumeUsd, cell: (row) => formatUsdFigure(row.volumeUsd) },
      { id: "bar", header: "", width: "minmax(40px,1fr)", captureHide: true, cell: (row) => <BarCell segments={[{ value: row.volumeUsd, tone: "native" }]} max={max} /> },
      { id: "net", header: "Net result", width: "auto", numeric: true, sortValue: (row) => row.netPnlUsd, cell: (row) => resultCell(row.netPnlUsd) },
      { id: "return", header: "Return", width: "auto", numeric: true, sortValue: (row) => row.pnlPct, cell: (row) => (row.pnlPct === null ? null : formatPct(row.pnlPct, { from: "percent", decimals: 2, signed: true })) },
      { id: "win", header: "Win rate", width: "auto", numeric: true, sortValue: (row) => row.winRate, cell: (row) => (row.winRate === null ? null : formatPct(row.winRate, { decimals: 0 })) },
      { id: "trades", header: "Trades", width: "auto", numeric: true, captureHide: true, sortValue: (row) => row.trades, cell: (row) => formatCount(row.trades) },
      { id: "fees", header: "Fees", width: "auto", numeric: true, captureHide: true, sortValue: (row) => row.feesUsd, cell: (row) => formatUsdFigure(row.feesUsd) },
      {
        id: "unrealized",
        header: "Unrealized, main perps",
        width: "auto",
        numeric: true,
        captureHide: true,
        sortValue: (row) => row.unrealizedPnlUsd,
        cell: (row) => (row.unrealizedPnlUsd === null ? <NoData reason="No open result on the main perps is known for this address" /> : resultCell(row.unrealizedPnlUsd)),
      },
    ];
    // Between a phone and 1280 px the unrealized result gives way, so the table fits its panel.
    return desk || phone ? all : all.filter((column) => !["unrealized"].includes(column.id));
  }, [data, desk, phone]);

  const words = `${rankingWindowWords(selection.window)}, by ${rankingByWords(selection.by)}`;
  const lead = data?.rows[0];
  const claim = lead && figures ? `Over ${rankingWindowWords(selection.window)}, ranked by ${rankingByWords(selection.by)}, the first of ${formatCount(figures.total ?? figures.rows)} addresses traded ${formatUsdFigure(lead.volumeUsd)}; ${formatCount(figures.inCohort)} of the first ${formatCount(figures.rows)} are in the cohort of top traders.` : undefined;

  return (
    <Panel
      id="perps-pos-leaderboard"
      title="Leaderboard"
      suffix={`all traders, ${words}`}
      control={
        <>
          <PanelSegment label="Ranked by" options={RANKING_BYS.map((entry) => ({ value: entry.value, label: entry.label }))} value={selection.by} onChange={(by: LeaderboardBy) => onSelect({ by })} />
          <PanelSegment label="Ranking window" options={RANKING_WINDOWS.map((entry) => ({ value: entry.value, label: entry.label }))} value={selection.window} onChange={(window: LeaderboardWindow) => onSelect({ window })} />
        </>
      }
      controlWraps
      capture={{ filename: "positioning-leaderboard", claim }}
      door={doorToTab("Order flow")}
      figures={
        figures && (
          <Figures>
            <Figure label="Addresses ranked" value={formatCount(figures.total)} sub={`first ${formatCount(figures.rows)} shown`} />
            <Figure size="sm" label="Volume" value={formatUsdFigure(figures.volumeUsd)} sub={`first ${formatCount(figures.rows)}`} />
            <Figure size="sm" label="Net result" value={formatUsdFigure(figures.netPnlUsd, { signed: true })} sub={`first ${formatCount(figures.rows)}`} />
            <Figure size="sm" label="In the cohort" value={figures.knownCohort === 0 ? "" : formatCount(figures.inCohort)} sub={`of the first ${formatCount(figures.rows)}`} />
          </Figures>
        )
      }
      legend={
        figures && (
          <Legend>
            <span>Cohort: the wallet is one of the top traders the page follows</span>
            <span>Net result: realized result minus fees</span>
            {/* Hyperliquid pays makers a rebate at the higher maker volume tiers: such a wallet's fees add up below zero. */}
            {data?.rows.some((row) => row.feesUsd !== null && row.feesUsd < 0) && <span>Fees below zero: maker rebates received</span>}
            {/* The column it speaks of is not in a Capture, so the note is not either. A plain span, not a legend item, so it wraps on a phone. */}
            <span data-capture-hide>Unrealized is of the moment the ranking was made, on the main perps: HIP-3 is not counted</span>
          </Legend>
        )
      }
      skeletonSize={10}
      reserveHeight={480}
      emptyLabel="No address ranked"
      {...state}
    >
      {data && <DataTable phoneColumns={["wallet", "net"]} caption={`Traders ranked over ${words}`} columns={columns} rows={data.rows} rowId={(row) => row.address} rowHeight={32} defaultSort={{ column: "rank", direction: "asc" }} pageSize={RANKING_PAGE_SIZE} captureRows={8} emptyLabel="No address" />}
    </Panel>
  );
}
