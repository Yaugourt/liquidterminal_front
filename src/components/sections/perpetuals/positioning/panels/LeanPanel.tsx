"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { MarketName } from "@/components/socle/DexTag";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { BAR_TONE_CLASS } from "@/components/socle/tones";
import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PerpsPositioning, PositioningCoins } from "@/services/perps";
import { marketHref, marketText } from "../../shared/labels";
import { coinFacts, coinSummary, COHORT_NOT_MARKET, LEAN_SIDE, leanRows, netSide, type CoinFacts } from "../model";
import { usePositioningPanel, type PositioningRead } from "../usePositioningPanel";

const pick = (answer: PerpsPositioning) => answer.coins;
const isEmpty = (data: PositioningCoins) => data.rows.length === 0;

/** A net position drawn from a centre line: shorts to the left, longs to the right, on one scale for the whole list. */
function NetBar({ net, max }: { net: number; max: number }) {
  const side = netSide(net);
  const width = `${Math.max(2, (Math.abs(net) / max) * 100).toFixed(1)}%`;
  return (
    <span aria-hidden className="flex w-full items-center">
      <span className="flex w-1/2 justify-end pr-px">{side === "short" && <i style={{ width }} className={`socle-grow-x block h-2 min-w-px rounded-[1px] ${BAR_TONE_CLASS.muted}`} />}</span>
      <span className="h-3 w-px shrink-0 bg-border-strong" />
      <span className="flex w-1/2 pl-px">{side === "long" && <i style={{ width }} className={`socle-grow-x block h-2 min-w-px rounded-[1px] ${BAR_TONE_CLASS.native}`} />}</span>
    </span>
  );
}

/**
 * The coins the cohort leans on most: the six most net long and the six most net short, as a bar from a centre
 * line, the net position and the cohort's own long share of the coin. Net is long minus short: a side, drawn with
 * the side tones and no direction colour. It is the cohort's net, not the market's.
 */
export function LeanPanel({ read }: { read: PositioningRead }) {
  const state = usePositioningPanel(read, pick, { isEmpty });
  const all = read.data?.coins.data ?? null;
  const facts = useMemo(() => (all ? coinFacts(all) : null), [all]);
  const summary = useMemo(() => (facts ? coinSummary(facts) : null), [facts]);
  const rows = useMemo(() => (facts ? leanRows(facts) : []), [facts]);
  const max = Math.max(1, ...rows.map((row) => Math.abs(row.netNotional)));
  const columns = useMemo<DataTableColumn<CoinFacts>[]>(
    () => [
      { id: "market", header: "Market", width: "minmax(64px,.8fr)", sortValue: (row) => marketText(row.coin), cell: (row) => <MarketName id={row.coin} href={marketHref(row.coin)} /> },
      { id: "bar", header: "", width: "minmax(56px,1.6fr)", cell: (row) => <NetBar net={row.netNotional} max={max} /> },
      { id: "net", header: "Net", width: "auto", numeric: true, sortValue: (row) => row.netNotional, cell: (row) => formatUsdFigure(row.netNotional, { signed: true }) },
      { id: "share", header: "Long share", width: "auto", numeric: true, sortValue: (row) => row.longShare, cell: (row) => (row.longShare === null ? null : formatPct(row.longShare, { decimals: 0 })) },
    ],
    [max]
  );
  const long = rows.find((row) => row.netNotional > 0);
  const short = rows.find((row) => row.netNotional < 0);
  const claim = long ? `The cohort of top traders, not the market, is most net long on ${marketText(long.coin)}, ${formatUsdFigure(long.netNotional, { signed: true })}${short ? `, and most net short on ${marketText(short.coin)}, ${formatUsdFigure(short.netNotional, { signed: true })}` : ""}.` : undefined;

  return (
    <Panel
      id="perps-pos-lean"
      title="Net positions"
      suffix={`${LEAN_SIDE} long, ${LEAN_SIDE} short`}
      capture={{ filename: "positioning-net-positions", claim }}
      figures={
        summary && (
          <Figures>
            <Figure label="Net long coins" value={formatCount(summary.netLong)} sub={`of ${formatCount(summary.coins)}`} />
            <Figure size="sm" label="Net short coins" value={formatCount(summary.netShort)} sub={`of ${formatCount(summary.coins)}`} />
          </Figures>
        )
      }
      legend={
        <Legend items={[{ label: "Net long", tone: "native" }, { label: "Net short", tone: "muted" }, { label: COHORT_NOT_MARKET }]} />
      }
      skeletonSize={12}
      reserveHeight={420}
      emptyLabel="The cohort holds no position"
      {...state}
    >
      {facts && (
        <DataTable
          caption="The coins the cohort is most net long and most net short"
          columns={columns}
          rows={rows}
          rowId={(row) => row.coin}
          rowHeight={32}
          captureRows={12}
          emptyLabel="No coin"
          rowTip={(row) => (
            <>
              <TipTitle>{marketText(row.coin)}</TipTitle>
              <TipLine>
                <TipFigure label="Long" value={formatUsdFigure(row.longNotional)} />
                <TipFigure label="Short" value={formatUsdFigure(row.shortNotional)} />
                <TipFigure label="Wallets" value={formatCount(row.traderCount)} />
              </TipLine>
            </>
          )}
        />
      )}
    </Panel>
  );
}
