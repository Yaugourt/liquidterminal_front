"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { SpotBookRow, SpotMarkets, SpotMarketsBooks } from "@/services/spot";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { costCell, depthCell, spreadCell } from "../../shared/book-cells";
import { BridgeMark } from "../../shared/cells";
import { bookBpText, pairText, readSpanText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { PairName } from "../cells";
import type { SortDir } from "../../shared/sort";
import { BOOK_SORTS, sortBooks, type BookSort } from "../model";
import type { SpotMarketsRead } from "../read";
import { PairLinks } from "../../shared/TokenLink";

const pick = (answer: SpotMarkets) => answer.books;
const EXPECTED = ["hyperliquid"] as const;
/** Rows of the table before "Show all". */
const ROWS = 10;
const SORT_OPTIONS = (Object.keys(BOOK_SORTS) as BookSort[]).map((value) => ({ value, label: BOOK_SORTS[value].label }));

const button = "focus-ring inline-flex h-7 items-center whitespace-nowrap rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-secondary hover:text-text-primary max-[760px]:h-8 max-[760px]:px-3";

type Rules = SpotMarketsBooks["rules"];

const depthHead = (rules: Rules) => `Depth ±${formatCount(rules.bandBp)} bp`;
const costHead = (rules: Rules) => `Cost of ${formatUsdAxis(rules.orderUsd)}, bp`;

function columns(rules: Rules): ReadonlyArray<FitColumn<SpotBookRow>> {
  return [
    { id: "pair", header: "Pair", width: track(120, true), need: 120, fold: 0, cell: (row) => <PairName pair={row} bridged={row.bridged} /> },
    { id: "volume", header: "Volume, 24h", width: track(84, true), need: 84, fold: 1, numeric: true, cell: (row) => volumeText(row.volume24h) },
    { id: "spread", header: "Spread, bp", width: track(96, true), need: 96, fold: 0, numeric: true, cell: spreadCell },
    { id: "depth", header: depthHead(rules), width: track(140, true), need: 140, fold: 0, numeric: true, cell: (row) => depthCell(row, rules) },
    { id: "cost", header: costHead(rules), width: track(116, true), need: 116, fold: 0, numeric: true, cell: (row) => costCell(row, rules) },
  ];
}

const sideText = (bp: number | null) => (bp === null ? "not absorbed" : `${bookBpText(bp)} bp`);

const bookTip = (row: SpotBookRow) => (
  <>
    <TipTitle>{pairText(row)}</TipTitle>
    {row.readAt !== null ? (
      <>
        <TipLine>
          <TipFigure label="Buy" value={sideText(row.buyBp)} />
          <TipFigure label="Sell" value={sideText(row.sellBp)} />
        </TipLine>
        <TipLine>{`Book read ${formatReadTime(row.readAt, "clock")}${row.source === "hypedexer" ? ", from HypeDexer" : ""}`}</TipLine>
      </>
    ) : (
      <TipLine>No book is held for this pair</TipLine>
    )}
  </>
);

/** What it costs to trade the largest pairs: the spread, the depth near the mid and the cost of one order, from their books. */
export function BooksPanel({ read }: { read: SpotMarketsRead }) {
  const phone = useIsPhone();
  const [sort, setSort] = useState<{ by: BookSort; dir: SortDir }>({ by: "volume", dir: BOOK_SORTS.volume.dir });
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.books ?? null;
  const data = block?.data ?? null;
  const rows = useMemo(() => sortBooks(data?.rows ?? [], sort.by, sort.dir), [data, sort]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const rules = data?.rules ?? null;
  const summary = data?.summary ?? null;
  const table = useMemo(() => (rules ? fitColumns(columns(rules), boxWidth) : []), [rules, boxWidth]);
  const note = block ? blockNote(block) : null;
  const span = summary && summary.readFrom !== null && summary.readTo !== null ? readSpanText(summary.readFrom, summary.readTo) : null;
  const count = data?.rows.length ?? 0;
  const claim = summary?.tightest ? `${pairText(summary.tightest)} has the tightest book of the ${formatCount(summary.pairsRead)} largest spot pairs read: ${bookBpText(summary.tightest.spreadBp)} bp.` : undefined;

  return (
    <Panel
      id="spot-markets-books"
      title="Book cost"
      suffix={data ? [`${formatCount(count)} largest pairs`, span === null ? null : `books read ${span}`].filter(Boolean).join(", ") : undefined}
      capture={{ filename: "spot-book-cost", claim }}
      figures={
        summary &&
        rules && (
          <Figures>
            {summary.tightest && <Figure label="Tightest book" word value={<PairLinks pair={summary.tightest} />} sub={`${bookBpText(summary.tightest.spreadBp)} bp spread`} />}
            {summary.widest && <Figure label="Widest book" size="sm" word value={<PairLinks pair={summary.widest} />} sub={`${bookBpText(summary.widest.spreadBp)} bp spread`} />}
            <Figure label={`Cannot absorb $${formatCount(rules.orderUsd)}`} size="sm" value={formatCount(summary.cannotAbsorb)} sub={`of ${formatCount(summary.pairsRead)} books read`} />
          </Figures>
        )
      }
      legend={
        data &&
        rules && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: `Cost: the worse of a buy and a sell of $${formatCount(rules.orderUsd)}, against the mid price` },
              { label: `Depth: both sides within ${formatCount(rules.bandBp)} bp of the mid price` },
              { label: `min: the ${formatCount(rules.levels)} levels read stop inside that band` },
              // A phone hides the head of the panel in its fold: the time of the books is written here.
              ...(phone && span !== null ? [{ label: `Books read ${span}` }] : []),
              ...(note ? [{ label: note }] : []),
            ]}
          >
            <span className="flex items-center gap-1.5">
              <BridgeMark />
              Bridged asset
            </span>
          </Legend>
        )
      }
      skeletonSize={ROWS}
      reserveHeight={420}
      emptyLabel="No book read"
      {...state}
    >
      {rules && (
        <>
          <div data-capture-hide className="mb-3 flex flex-wrap items-center gap-2 text-[12px] leading-4 text-text-secondary">
            <span>Sort by</span>
            <PanelSegment<BookSort> label="Sort the books by" options={SORT_OPTIONS} value={sort.by} onChange={(by) => by !== sort.by && setSort({ by, dir: BOOK_SORTS[by].dir })} />
            <button type="button" className={button} onClick={() => setSort({ by: sort.by, dir: sort.dir === "asc" ? "desc" : "asc" })} aria-label={`Order: ${BOOK_SORTS[sort.by].words[sort.dir]}. Reverse it`}>
              {BOOK_SORTS[sort.by].words[sort.dir]}
            </button>
          </div>
          {phone ? (
            <PhoneCards
              rows={rows}
              rowId={(row) => row.coin}
              title="Book cost"
              description="The spread, the depth and the cost of an order of the largest pairs."
              card={(row) => (
                <PhoneCard
                  head={
                    <>
                      <PairName pair={row} bridged={row.bridged} />
                      <span className="mono ml-auto whitespace-nowrap text-[13px] text-text-secondary">{volumeText(row.volume24h)}</span>
                    </>
                  }
                  values={[
                    <CardValue key="s" label="Spread, bp" value={spreadCell(row)} />,
                    <CardValue key="d" label={depthHead(rules)} value={depthCell(row, rules)} />,
                    <CardValue key="c" label={costHead(rules)} value={costCell(row, rules)} />,
                  ]}
                />
              )}
            />
          ) : (
            <div ref={boxRef} className="min-w-0">
              <DataTable caption="Spread, depth and cost of the largest spot pairs" columns={table} rows={rows} rowId={(row) => row.coin} rowHeight={32} rowTip={bookTip} pageSize={ROWS} captureRows={ROWS} emptyLabel="No book read" />
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
