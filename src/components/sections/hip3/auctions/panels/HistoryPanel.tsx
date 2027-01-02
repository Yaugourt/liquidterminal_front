"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, truncateAddress } from "@/lib/formatters/numberFormatting";
import type { Hip3AuctionHistoryRow, Hip3AuctionHistorySize, Hip3Auctions } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { MarketLink } from "../../dex/MarketLink";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { dateText, instantText, spanText } from "../../shared/labels";
import { hypeFigure, REASON } from "../labels";
import { columnEmpty, moreSize } from "../model";
import type { Hip3AuctionsRead } from "../read";

const pick = (answer: Hip3Auctions) => answer.history;
const EXPECTED = ["hypedexer"] as const;

const noTaker = <span className="text-text-secondary">No taker</span>;
const clearedCell = (row: Hip3AuctionHistoryRow) => (row.clearedPriceHype === null ? noTaker : hypeFigure(row.clearedPriceHype));
const takenCell = (row: Hip3AuctionHistoryRow) =>
  row.status === "expired" ? <NoData reason={REASON.noTaker} /> : row.takenAfterS === null ? <NoData reason={REASON.takenAfter} /> : spanText(row.takenAfterS);
const marketCell = (row: Hip3AuctionHistoryRow) => (row.market === null ? <NoData reason={row.status === "expired" ? REASON.noTaker : REASON.market} /> : <MarketCell market={row.market} />);
const winnerCell = (row: Hip3AuctionHistoryRow) => (row.winner === null ? <NoData reason={row.status === "expired" ? REASON.noTaker : REASON.winner} /> : <Wallet address={row.winner} />);

/** The market a taker registered: a link to its Perpetuals page with its DEX tag. */
function MarketCell({ market }: { market: string }) {
  const colon = market.indexOf(":");
  return (
    <span className="inline-flex min-w-0 max-w-full items-center">
      <MarketLink id={market} />
      {colon > 0 && <em className="ml-1.5 shrink-0 rounded-[3px] border border-border-subtle px-1 font-sans text-[12px] not-italic leading-4 text-text-secondary">{market.slice(0, colon)}</em>}
    </span>
  );
}

interface HistoryPanelProps {
  read: Hip3AuctionsRead;
  /** The size of the history asked of the back (20 by default). */
  asked: Hip3AuctionHistorySize;
  /** The visitor wants more past auctions. */
  onMore: (size: Hip3AuctionHistorySize) => void;
}

/**
 * The past deploy auctions, newest first: when each ended, its start price, the price it cleared at (or "No taker"),
 * how long a taker waited (an estimate, said once in the column header), and, when the source gives them, the market and
 * the signer. The source gives a winner for few auctions: a missing one is a dash with the reason, never a guess and
 * never paired with a registration. The table never scrolls sideways on a desktop width: the winner folds first, then
 * the market and the wait, and what a folded column said stays in the row's tip. 20 slots are read; more are asked for.
 */
export function HistoryPanel({ read, asked, onMore }: HistoryPanelProps) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const answer = read.data;
  const data = answer?.history.data ?? null;
  const rows = useMemo(() => data?.rows ?? [], [data]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const loading = answer !== null && answer.query.history !== asked;

  const columns = useMemo(() => {
    const none = (value: (row: Hip3AuctionHistoryRow) => unknown) => columnEmpty(rows, value);
    const list: Array<FitColumn<Hip3AuctionHistoryRow> | false> = [
      { id: "ended", header: "Ended, UTC", width: track(136), need: 136, fold: 0, sortValue: (row) => row.endedAt, cell: (row) => <span title={dateText(row.endedAt)}>{instantText(row.endedAt)}</span> },
      { id: "start", header: "Start", width: track(76), need: 76, fold: 0, numeric: true, sortValue: (row) => row.startPriceHype, cell: (row) => hypeFigure(row.startPriceHype) },
      { id: "cleared", header: "Cleared", width: track(84), need: 84, fold: 0, numeric: true, sortValue: (row) => row.clearedPriceHype, cell: clearedCell },
      !none((row) => row.takenAfterS) && { id: "taken", header: "Taken after, est.", width: track(128), need: 128, fold: 2, numeric: true, sortValue: (row) => row.takenAfterS, cell: takenCell },
      !none((row) => row.market) && { id: "market", header: "Market", width: track(120), need: 120, fold: 3, firstDirection: "asc", sortValue: (row) => row.market, cell: marketCell },
      !none((row) => row.winner) && { id: "winner", header: "Winner", width: track(176, true), need: 176, fold: 4, cell: winnerCell },
    ];
    return fitColumns(list.filter((column): column is FitColumn<Hip3AuctionHistoryRow> => column !== false), phone ? 0 : boxWidth);
  }, [rows, phone, boxWidth]);

  const tip = (row: Hip3AuctionHistoryRow) => (
    <>
      <TipTitle>{`${instantText(row.startedAt)} to ${instantText(row.endedAt)}`}</TipTitle>
      <TipLine>
        <TipFigure label="Start" value={`${hypeFigure(row.startPriceHype)} HYPE`} />
        {row.clearedPriceHype !== null ? <TipFigure label="Cleared" value={`${hypeFigure(row.clearedPriceHype)} HYPE`} /> : <span>No taker</span>}
        {row.takenAfterS !== null && <TipFigure label="Taken after, est." value={spanText(row.takenAfterS)} />}
      </TipLine>
      {(row.market !== null || row.winner !== null) && (
        <TipLine>
          {row.market !== null && <TipFigure label="Market" value={row.market} />}
          {row.winner !== null && <TipFigure label="Winner" value={truncateAddress(row.winner)} />}
        </TipLine>
      )}
    </>
  );

  const stats = data?.stats;
  const more = moreSize(rows.length, asked);
  const winners = rows.filter((row) => row.winner !== null).length;
  const cleared = rows.filter((row) => row.status === "closed").length;
  const shownIds = new Set(columns.map((column) => column.id));
  const winnerMissing = (shownIds.has("winner") || shownIds.has("market")) && winners < cleared;
  const waitMissing = shownIds.has("taken") && rows.some((row) => row.takenAfterS === null);

  return (
    <Panel
      id="hip3-auctions-history"
      title="Past auctions"
      suffix={`HYPE, last ${formatCount(rows.length)}`}
      capture={{ filename: "hip3-auctions-past", claim: stats ? `Of the last ${formatCount(rows.length)} deploy auctions, ${formatCount(stats.closed)} found a taker and ${formatCount(stats.expired)} ended with none.` : undefined }}
      figures={
        stats && (
          <Figures>
            <Figure label="Cleared" value={formatCount(stats.closed)} sub={`of ${formatCount(stats.closed + stats.expired)} auctions`} />
            <Figure label="No taker" size="sm" value={formatCount(stats.expired)} sub={`of ${formatCount(stats.closed + stats.expired)} auctions`} />
            <Figure label="Winner known" size="sm" value={formatCount(winners)} sub={`of ${formatCount(cleared)} cleared`} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            ...(winnerMissing ? [{ label: "A dash: the source gives no winner" }] : []),
            ...(waitMissing ? [{ label: "A dash in the wait: no fall to measure, or no taker" }] : []),
          ]}
        />
      }
      emptyLabel="No past auction"
      skeletonSize={8}
      reserveHeight={300}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => String(row.startedAt)}
          title="Past auctions"
          description="The past deploy auctions, newest first, with the price each one cleared at."
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <span className="mono">{instantText(row.endedAt)}</span>
                  {row.market !== null && <span className="ml-auto min-w-0 truncate text-[13px]"><MarketCell market={row.market} /></span>}
                </>
              }
              values={[
                <CardValue key="s" label="Start" value={hypeFigure(row.startPriceHype)} />,
                <CardValue key="c" label="Cleared" value={clearedCell(row)} />,
                <CardValue key="t" label="Taken after, est." value={takenCell(row)} />,
              ]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Past deploy auctions" columns={columns} rows={rows} rowId={(row) => String(row.startedAt)} rowHeight={32} rowTip={tip} captureRows={10} emptyLabel="No past auction" />
        </div>
      )}
      {more !== null && (
        <div className="mt-3 flex items-center gap-2 text-[12px] text-text-secondary">
          <button type="button" disabled={loading} onClick={() => onMore(more)} className="focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 font-medium text-text-primary disabled:opacity-45 max-[760px]:h-11">
            {loading ? "Reading" : `Show the last ${more}`}
          </button>
        </div>
      )}
    </Panel>
  );
}
