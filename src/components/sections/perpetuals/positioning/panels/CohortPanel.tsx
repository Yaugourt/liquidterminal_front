"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsPositioning, PositioningMember, PositioningMembers } from "@/services/perps";
import { doorToTab } from "../../shared/labels";
import { Wallet } from "../../shared/Wallet";
import { resultCell } from "../../shared/cells";
import { TopPositions } from "../cells";
import { cohortFigures, cohortNoun, cohortRule, COHORT_NOT_MARKET, filterMembers, memberFigures, PICK_FILTERS, pickedByWords, type PickFilter } from "../model";
import { usePositioningPanel, type PositioningRead } from "../usePositioningPanel";
import { useMinWidth } from "../../shared/useMinWidth";

const pick = (answer: PerpsPositioning) => answer.members;
const isEmpty = (data: PositioningMembers) => data.rows.length === 0;

/**
 * The wallets of the cohort: the address (a door to the wallet tracker), which list picked it, its volume and
 * result over the last 24 hours, win rate and trades, and what it holds now: exposure (long over short), net,
 * positions, account value and its three largest positions. The cohort is the first wallets by 24 hour volume, then the
 * best results, up to the cap: it is not the market and it changes at every reading. The members block is separate
 * from the book, so a book without its members leaves the rest of the page complete.
 */
export function CohortPanel({ read }: { read: PositioningRead }) {
  const state = usePositioningPanel(read, pick, { isEmpty });
  const [filter, setFilter] = useState<PickFilter>("all");
  const answer = read.data;
  const members = answer?.members.data?.rows ?? null;
  const cohort = answer?.cohort.data ?? null;
  const rows = useMemo(() => (members ? filterMembers(members, filter) : []), [members, filter]);
  const figures = useMemo(() => (members ? memberFigures(members) : null), [members]);
  const makeup = useMemo(() => (cohort ? cohortFigures(cohort, members) : null), [cohort, members]);
  // Below 1440 px the two quieter 24 h columns (win rate, trades) are left out, and below 1280 px the Picked by
  // column too (the filter of the head says it), so the table fits its box on a desktop with no sideways scroll;
  // the Report's table keeps them all.
  const xwide = useMinWidth(1600);
  const wide = useMinWidth(1440);
  // On a phone every column is kept: the table folds what it cannot show into each row.
  const phone = !useMinWidth(761);
  const columns = useMemo<DataTableColumn<PositioningMember>[]>(() => {
    const max = Math.max(1, ...rows.map((row) => row.volume24hUsd ?? 0));
    const maxGross = Math.max(1, ...rows.map((row) => row.grossNotional));
    const all: DataTableColumn<PositioningMember>[] = [
      { id: "wallet", header: "Wallet", width: "max-content", sortValue: (row) => row.address, cell: (row) => <Wallet address={row.address} /> },
      { id: "picked", header: "Picked by", width: "max-content", sortValue: (row) => pickedByWords(row.pickedBy), cell: (row) => pickedByWords(row.pickedBy) },
      { id: "volume", header: "Volume 24h", width: "auto", numeric: true, sortValue: (row) => row.volume24hUsd, cell: (row) => formatUsdFigure(row.volume24hUsd) },
      { id: "bar", header: "", width: "minmax(32px,1fr)", captureHide: true, cell: (row) => <BarCell segments={[{ value: row.volume24hUsd ?? 0, tone: "native" }]} max={max} /> },
      { id: "pnl", header: "Result 24h", width: "auto", numeric: true, sortValue: (row) => row.pnl24hUsd, cell: (row) => resultCell(row.pnl24hUsd) },
      { id: "win", header: "Win rate 24h", width: "auto", numeric: true, sortValue: (row) => row.winRate24h, cell: (row) => (row.winRate24h === null ? null : formatPct(row.winRate24h, { decimals: 0 })) },
      { id: "trades", header: "Trades 24h", width: "auto", numeric: true, captureHide: true, sortValue: (row) => row.trades24h, cell: (row) => (row.trades24h === null ? null : formatCount(row.trades24h)) },
      // What the wallet holds now, from the same wallet states as the cohort's book: its exposure drawn long over short as the Long and short table does.
      { id: "gross", header: "Exposure", width: "auto", numeric: true, sortValue: (row) => row.grossNotional, cell: (row) => formatUsdFigure(row.grossNotional) },
      {
        id: "splitBar",
        header: "",
        width: "minmax(32px,1fr)",
        captureHide: true,
        cell: (row) => (
          <BarCell
            segments={[
              { value: row.longNotional, tone: "native" },
              { value: row.shortNotional, tone: "muted" },
            ]}
            max={maxGross}
          />
        ),
      },
      { id: "net", header: "Net", width: "auto", numeric: true, sortValue: (row) => row.netNotional, cell: (row) => formatUsdFigure(row.netNotional, { signed: true }) },
      { id: "account", header: "Account", width: "auto", numeric: true, captureHide: true, sortValue: (row) => row.accountValueUsd, cell: (row) => formatUsdFigure(row.accountValueUsd) },
      { id: "top", header: "Largest positions", width: "max-content", captureHide: true, cell: (row) => <TopPositions positions={row.topCoins} total={row.positions} /> },
    ];
    return all.filter((column) => phone || ((xwide || column.id !== "trades") && (wide || (column.id !== "win" && column.id !== "picked"))));
  }, [rows, xwide, wide, phone]);

  const claim = members && figures ? `The cohort of ${cohortNoun(cohort)} traded ${formatUsdFigure(figures.volumeUsd)} over 24 hours with a result of ${formatUsdFigure(figures.pnlUsd, { signed: true })}; ${COHORT_NOT_MARKET.toLowerCase()}.` : undefined;

  return (
    <Panel
      id="perps-pos-cohort"
      title="Top traders"
      suffix={`${cohortNoun(cohort)}, 24h`}
      control={<PanelSegment label="Picked by" options={PICK_FILTERS} value={filter} onChange={setFilter} />}
      controlWraps
      capture={{ filename: "positioning-top-traders", claim }}
      door={doorToTab("Order flow")}
      figures={
        figures && (
          <Figures>
            <Figure label="Wallets" value={formatCount(figures.count)} sub={makeup ? `${formatCount(makeup.onVolumeList)} on the volume list` : ""} />
            <Figure size="sm" label="Volume 24h" value={formatUsdFigure(figures.volumeUsd)} sub="of these wallets" />
            <Figure size="sm" label="Result 24h" value={formatUsdFigure(figures.pnlUsd, { signed: true })} sub="of these wallets" />
            <Figure size="sm" label="On both lists" value={makeup && makeup.onBoth !== null ? formatCount(makeup.onBoth) : ""} sub={makeup ? `${formatCount(makeup.onResultList)} on the result list` : ""} />
          </Figures>
        )
      }
      legend={
        members && (
          <Legend items={[{ label: "Long", tone: "native", captureHide: true }, { label: "Short", tone: "muted", captureHide: true }]}>
            <span>{`Picked: ${cohortRule(cohort)}`}</span>
            <span>Native perpetuals only</span>
            <span>{COHORT_NOT_MARKET}</span>
          </Legend>
        )
      }
      skeletonSize={10}
      reserveHeight={480}
      emptyLabel="The cohort has no member"
      {...state}
    >
      {members && <DataTable phoneColumns={["wallet", "pnl"]} caption="The wallets of the cohort of top traders" columns={columns} rows={rows} rowId={(row) => row.address} rowHeight={32} defaultSort={{ column: "volume", direction: "desc" }} pageSize={20} captureRows={8} emptyLabel="No wallet" />}
    </Panel>
  );
}
