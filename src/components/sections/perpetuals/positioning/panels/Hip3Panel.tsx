"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3LeaderboardData, Hip3LeaderboardRow, PerpsPositioningHip3Leaderboard } from "@/services/perps";
import { doorToHip3 } from "../../shared/labels";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { resultCell } from "../../shared/cells";
import { CohortTag, RankedWallet } from "../cells";
import { hip3Figures, RANKING_PAGE_SIZE } from "../model";
import { RANKING_SOURCES, type RankingRead } from "../usePositioningPanel";

export type Hip3Read = RankingRead<PerpsPositioningHip3Leaderboard>;

const pick = (answer: PerpsPositioningHip3Leaderboard) => answer.ranking;
const isEmpty = (data: Hip3LeaderboardData) => data.rows.length === 0;

/**
 * The first 50 traders by volume on the HIP-3 markets, all DEXs together, over a rolling window the provider does
 * not publish, with the wallets that are in the cohort marked (the cohort itself is read on native perpetuals only).
 * Its own read and states, like the other ranking. The provider ranks by volume only: the result column sorts
 * these 50 rows and does not make a ranking by result.
 */
export function Hip3Panel({ read }: { read: Hip3Read }) {
  const base = useBlockPanel(read, pick, { expected: RANKING_SOURCES, isEmpty });
  const state = read.notReady ? { ...base, status: "empty" as const, emptyLabel: "Preparing the ranking" } : base;
  const data = read.data?.ranking.data ?? null;
  const figures = useMemo(() => (data ? hip3Figures(data) : null), [data]);
  const columns = useMemo<DataTableColumn<Hip3LeaderboardRow>[]>(() => {
    const max = Math.max(1, ...(data?.rows ?? []).map((row) => row.volumeUsd));
    return [
      { id: "rank", header: "#", width: "40px", numeric: true, sortValue: (row) => row.rank, firstDirection: "asc", cell: (row) => formatCount(row.rank) },
      { id: "wallet", header: "Wallet", width: "max-content", sortValue: (row) => row.address, cell: (row) => <RankedWallet address={row.address} inCohort={row.inCohort} /> },
      { id: "cohort", header: "Top traders cohort", width: "auto", foldOnly: true, blankWhenAbsent: true, cell: (row) => (row.inCohort === true ? <CohortTag /> : row.inCohort === false ? "No" : null) },
      { id: "volume", header: "Volume", width: "auto", numeric: true, sortValue: (row) => row.volumeUsd, cell: (row) => formatUsdFigure(row.volumeUsd) },
      { id: "bar", header: "", width: "minmax(40px,1fr)", captureHide: true, cell: (row) => <BarCell segments={[{ value: row.volumeUsd, tone: "hip3" }]} max={max} /> },
      { id: "result", header: "Realized result", width: "auto", numeric: true, sortValue: (row) => row.realizedPnlUsd, cell: (row) => resultCell(row.realizedPnlUsd) },
      { id: "fees", header: "Fees", width: "auto", numeric: true, sortValue: (row) => row.feesUsd, cell: (row) => formatUsdFigure(row.feesUsd) },
      { id: "trades", header: "Trades", width: "auto", numeric: true, sortValue: (row) => row.trades, cell: (row) => formatCount(row.trades) },
    ];
  }, [data]);

  const lead = data?.rows[0];
  const claim = lead && figures ? `The first of ${formatCount(figures.rows)} traders on HIP-3 markets by volume traded ${formatUsdFigure(lead.volumeUsd)}; ${formatCount(figures.inCohort)} of them are in the cohort of top traders, which is read on native perpetuals only.` : undefined;

  return (
    <Panel
      id="perps-pos-hip3"
      title="HIP-3 leaderboard"
      suffix="by volume, all DEXs"
      capture={{ filename: "positioning-hip3-leaderboard", claim }}
      door={doorToHip3()}
      figures={
        figures && (
          <Figures>
            <Figure label="Addresses" value={formatCount(figures.rows)} sub="ranked by volume" />
            <Figure size="sm" label="Volume" value={formatUsdFigure(figures.volumeUsd)} sub={`first ${formatCount(figures.rows)}`} />
            <Figure size="sm" label="Realized result" value={formatUsdFigure(figures.realizedPnlUsd, { signed: true })} sub={`first ${formatCount(figures.rows)}`} />
            <Figure size="sm" label="In the cohort" value={figures.knownCohort === 0 ? "" : formatCount(figures.inCohort)} sub={`of the first ${formatCount(figures.rows)}`} />
          </Figures>
        )
      }
      legend={
        figures && (
          <Legend>
            <Legend items={[{ label: "HIP-3 volume", tone: "hip3" }]} />
            <span>Cohort: the wallet is one of the top traders the page follows, read on native perpetuals</span>
            {/* Hyperliquid pays makers a rebate at the higher maker volume tiers: such a wallet's fees add up below zero. */}
            {data?.rows.some((row) => row.feesUsd !== null && row.feesUsd < 0) && <span>Fees below zero: maker rebates received</span>}
          </Legend>
        )
      }
      skeletonSize={10}
      reserveHeight={420}
      emptyLabel="No address ranked"
      {...state}
    >
      {data && <DataTable phoneColumns={["wallet", "result"]} caption="Traders ranked by volume on HIP-3 markets" columns={columns} rows={data.rows} rowId={(row) => row.address} rowHeight={32} defaultSort={{ column: "rank", direction: "asc" }} pageSize={RANKING_PAGE_SIZE} captureRows={8} emptyLabel="No address" />}
    </Panel>
  );
}
