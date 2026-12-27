"use client";

import { useCallback, useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotMarkets, SpotPairRow } from "@/services/spot";
import { CardValue, PhoneCard } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { listButton, ListInstead } from "../../shared/ListInstead";
import { BridgeMark } from "../../shared/cells";
import { spotDoor } from "../../shared/doors";
import { pairText, shareText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { changeValue, PairName, priceValue, volumeValue } from "../cells";
import { filterPairs, idleMatching, NO_PAIR_FILTERS, PAIR_SORTS, sortPairs, type PairFilters } from "../model";
import type { SpotMarketsRead } from "../read";
import { PairsTools, type PairOrder } from "./PairsTools";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";

const pick = (answer: SpotMarkets) => answer.pairs;
const EXPECTED = ["hyperliquid"] as const;
/** Rows added at a time: on a desktop, on a phone. */
const PAGE = 20;
const PHONE_PAGE = 10;

const shareValue = (row: SpotPairRow) => (row.share === null ? <NoData reason="The volume of this pair is not known" /> : shareText(row.share));

function columns(max: number): ReadonlyArray<FitColumn<SpotPairRow>> {
  return [
    { id: "pair", header: "Pair", width: track(150, true), need: 150, fold: 0, cell: (row) => <PairName pair={row} bridged={row.bridged} /> },
    {
      id: "volume",
      header: "Volume, 24h",
      width: track(170, true),
      need: 170,
      fold: 0,
      numeric: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-1 items-center justify-end gap-3">
          {/* No bar under a hundredth of the longest one shown: a pixel says nothing. */}
          <span className="min-w-0 flex-1">{row.volume24h !== null && max > 0 && row.volume24h >= max / 100 && <BarCell segments={[{ value: row.volume24h, tone: "hip3" }]} max={max} />}</span>
          <span className="mono min-w-[64px] shrink-0 whitespace-nowrap text-right">{volumeValue(row)}</span>
        </span>
      ),
    },
    { id: "price", header: "Price", width: track(110, true), need: 110, fold: 1, numeric: true, cell: priceValue },
    { id: "change", header: "24h change", width: track(104, true), need: 104, fold: 0, numeric: true, cell: changeValue },
    { id: "share", header: "Share of spot volume", width: track(132), need: 132, fold: 2, numeric: true, cell: shareValue },
  ];
}

const pairTip = (row: SpotPairRow) => (
  <>
    <TipTitle>{pairText(row)}</TipTitle>
    {row.fullName !== null && <TipLine>{row.fullName}</TipLine>}
    <TipLine>
      <TipFigure label="Named" value={row.coin} />
      <TipFigure label="Quoted in" value={row.quote.name} />
      {row.volume24h !== null && <TipFigure label="Volume, 24h" value={volumeText(row.volume24h)} />}
    </TipLine>
  </>
);

/**
 * Every listed spot pair: searched, filtered, sorted and shown a few rows more at a time, all from the one answer, so
 * nothing here reads anything.
 */
export function PairsPanel({ read }: { read: SpotMarketsRead }) {
  const phone = useIsPhone();
  const page = phone ? PHONE_PAGE : PAGE;
  const [filters, setFilters] = useState<PairFilters>(NO_PAIR_FILTERS);
  const [order, setOrder] = useState<PairOrder>({ by: "volume", dir: PAIR_SORTS.volume.dir });
  /** How many pages of rows are shown; another filter or order starts at the first one again. */
  const [pages, setPages] = useState(1);
  const onFilters = useCallback((patch: Partial<PairFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPages(1);
  }, []);
  const onOrder = useCallback((next: PairOrder) => {
    setOrder(next);
    setPages(1);
  }, []);

  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.pairs ?? null;
  const all = useMemo(() => block?.data?.rows ?? [], [block]);
  const listed = useMemo(() => sortPairs(filterPairs(all, filters), order.by, order.dir), [all, filters, order]);
  const shown = listed.slice(0, pages * page);
  const max = Math.max(0, ...shown.map((row) => row.volume24h ?? 0));
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const table = useMemo(() => fitColumns(columns(max), boxWidth), [max, boxWidth]);
  const idle = idleMatching(all, filters);
  const hidden = filters.idle ? 0 : idle;
  const more = Math.min(page, listed.length - shown.length);
  const note = block ? blockNote(block) : null;
  const first = listed[0];
  const claim = first ? `${pairText(first)} leads ${formatCount(listed.length)} of ${formatCount(all.length)} spot pairs, sorted by ${PAIR_SORTS[order.by].label.toLowerCase()}.` : undefined;

  return (
    <Panel
      id="spot-markets-pairs"
      title="All pairs"
      suffix="24h"
      capture={shown.length > 0 ? { filename: "spot-pairs", claim } : false}
      legend={
        <Legend
          className="!whitespace-normal"
          items={[
            { label: "Price: the mid of the book, in the quote token; grey without a trade in 24h" },
            { label: "Change: the price against the price 24h before" },
            ...(note ? [{ label: note }] : []),
          ]}
        >
          <span className="flex items-center gap-1.5">
            <BridgeMark />
            Bridged asset
          </span>
        </Legend>
      }
      door={spotDoor("Tokens")}
      skeletonSize={10}
      reserveHeight={480}
      emptyLabel="No pair listed"
      {...state}
    >
      {block?.data && (
        <>
          <PairsTools rows={all} filters={filters} onFilters={onFilters} order={order} onOrder={onOrder} phone={phone} />
          {listed.length === 0 ? (
            <ListInstead
              text={hidden > 0 ? "No pair that traded matches." : "No pair matches."}
              action={hidden > 0 ? { label: `Show the ${formatCount(hidden)} idle ${hidden === 1 ? "pair that matches" : "pairs that match"}`, onClick: () => onFilters({ idle: true }) } : { label: "Clear the search and filters", onClick: () => onFilters(NO_PAIR_FILTERS) }}
            />
          ) : phone ? (
            <ul data-pairs-cards className="-mx-4">
              {shown.map((row) => (
                <PhoneCard
                  key={row.coin}
                  head={<PairName pair={row} bridged={row.bridged} />}
                  values={[<CardValue key="v" label="Volume, 24h" value={volumeValue(row)} />, <CardValue key="p" label="Price" value={priceValue(row)} />, <CardValue key="c" label="24h change" value={changeValue(row)} />]}
                />
              ))}
            </ul>
          ) : (
            <div ref={boxRef} className="min-w-0">
              <DataTable caption="The spot pairs" columns={table} rows={shown} rowId={(row) => row.coin} rowHeight={32} rowTip={pairTip} captureRows={10} emptyLabel="No pair matches" />
            </div>
          )}
          <p data-pairs-count data-capture-hide className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px] leading-4 text-text-secondary">
            <span aria-live="polite">{`Showing ${formatCount(shown.length)} of ${formatCount(listed.length)} ${listed.length === 1 ? "pair" : "pairs"}`}</span>
            {hidden > 0 && <span>{`${formatCount(hidden)} idle ${hidden === 1 ? "pair" : "pairs"} hidden`}</span>}
            {more > 0 && (
              <button type="button" className={listButton} onClick={() => setPages((current) => current + 1)}>
                {`Show ${formatCount(more)} more`}
              </button>
            )}
          </p>
        </>
      )}
    </Panel>
  );
}
