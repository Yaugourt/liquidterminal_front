"use client";

import { memo, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotTokensAnswer, SpotTokensRow } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { CardValue, PhoneCard } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { capColumnShown } from "../../shared/cap-column";
import { BridgeMark } from "../../shared/cells";
import { spotDoor } from "../../shared/doors";
import { ListFoot } from "../../shared/ListFoot";
import { ListInstead } from "../../shared/ListInstead";
import { blockNote } from "../../shared/reasons";
import { sortBy } from "../../shared/sort";
import { basisValue, capOrBasis, capValue, deployedValue, deployerValue, priceValue, supplyValue, TokenCell, volumeValue } from "../cells";
import { basisOf, filterTokens, listFloor, NO_TOKEN_FILTERS, TOKEN_SORTS } from "../model";
import type { SpotTokensRead } from "../read";
import type { TokenList } from "../useTokenList";
import { TokenTools } from "./TokenTools";

const pick = (answer: SpotTokensAnswer) => answer.tokens;
const EXPECTED = ["hyperliquid"] as const;
/** Rows added at a time: on a desktop, on a phone. */
const PAGE = 20;
const PHONE_PAGE = 10;

/** The bridge mark beside a name, unless the supply basis of the same row already says it. */
const marked = (row: SpotTokensRow, basisDrawn: boolean) => row.bridged === true && !(basisDrawn && basisOf(row) === "bridged");

function columns(floor: number | null, capColumn: boolean): ReadonlyArray<FitColumn<SpotTokensRow>> {
  const list: Array<FitColumn<SpotTokensRow> | false> = [
    { id: "token", header: "Token", width: track(148, true), need: 148, fold: 0, cell: (row) => <TokenCell row={row} mark={marked(row, true)} /> },
    { id: "volume", header: "Volume, 24h", width: track(104, true), need: 104, fold: 0, numeric: true, cell: volumeValue },
    { id: "price", header: "Price", width: track(96), need: 96, fold: 1, numeric: true, cell: priceValue },
    { id: "supply", header: "Circulating supply", width: track(112), need: 112, fold: 2, numeric: true, cell: supplyValue },
    capColumn && { id: "cap", header: "Market cap", width: track(88), need: 88, fold: 0, numeric: true, cell: capValue },
    // Wide enough on a desktop for "Holder list not available for this token yet" to stay on one line.
    { id: "basis", header: "Supply basis", width: "minmax(164px,1.8fr)", need: 164, fold: 0, cell: (row) => basisValue(row, floor, capColumn) },
    { id: "pairs", header: "Pairs", width: track(40), need: 40, fold: 3, numeric: true, cell: (row) => formatCount(row.pairs) },
    { id: "deployer", header: "Deployer", width: track(104), need: 104, fold: 4, cell: deployerValue },
    { id: "deployed", header: "Deployed", width: track(88), need: 88, fold: 5, numeric: true, captureHide: true, cell: deployedValue },
  ];
  return list.filter((column): column is FitColumn<SpotTokensRow> => column !== false);
}

const tokenTip = (row: SpotTokensRow) => (
  <>
    <TipTitle>{row.name}</TipTitle>
    {row.fullName !== null && <TipLine>{row.fullName}</TipLine>}
    <TipLine>
      <TipFigure label="Token number" value={String(row.index)} />
      <TipFigure label="Pairs" value={formatCount(row.pairs)} />
      {row.marketCap !== null && <TipFigure label="Market cap" value={formatUsdFigure(row.marketCap)} />}
    </TipLine>
    <TipLine>
      <span className="mono">{row.tokenId}</span>
    </TipLine>
  </>
);

/**
 * Every listed token: searched, filtered, sorted and shown a few rows more at a time, all from the one answer, so
 * nothing here reads anything. It is drawn again only when the answer or a choice of the visitor changes.
 */
export const TokensPanel = memo(function TokensPanel({ read, list }: { read: SpotTokensRead; list: TokenList }) {
  const phone = useIsPhone();
  const page = phone ? PHONE_PAGE : PAGE;
  const { filters, order, pages } = list;

  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.tokens ?? null;
  const all = useMemo(() => block?.data?.rows ?? [], [block]);
  const floor = read.data ? listFloor(read.data) : null;
  const listed = useMemo(() => sortBy(filterTokens(all, filters), TOKEN_SORTS[order.by].value, order.dir), [all, filters, order]);
  const shown = useMemo(() => listed.slice(0, pages * page), [listed, pages, page]);
  // The cap column is for the rows listed: a filter on the verified tokens brings it back.
  const capColumn = capColumnShown(listed.map((row) => row.marketCap));
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const table = useMemo(() => fitColumns(columns(floor, capColumn), boxWidth), [floor, capColumn, boxWidth]);
  const unpaired = useMemo(() => (filters.pair ? filterTokens(all, { ...filters, pair: false }).length - filterTokens(all, filters).length : 0), [all, filters]);
  const more = Math.min(page, listed.length - shown.length);
  const note = block ? blockNote(block) : null;
  const first = listed[0];
  // A note speaks only of what is drawn: a phone card has no supply, a narrow table may fold it.
  const drawn = (id: string) => (phone ? id !== "supply" : table.some((column) => column.id === id));
  const markDrawn = shown.some((row) => marked(row, !phone));
  const claim = first ? `${first.name} leads ${formatCount(listed.length)} of ${formatCount(all.length)} spot tokens, sorted by ${TOKEN_SORTS[order.by].label.toLowerCase()}.` : undefined;

  return (
    <Panel
      id="spot-tokens-list"
      title="All tokens"
      suffix="24h"
      capture={shown.length > 0 ? { filename: "spot-all-tokens", claim } : false}
      legend={
        <Legend
          className="!whitespace-normal"
          items={[
            ...(drawn("price") ? [{ label: "Price: the mid of the USDC pair; grey without a trade in 24h" }] : []),
            { label: "Market cap: circulating supply x price" },
            ...(drawn("supply") ? [{ label: "A bridged token's supply, in grey, is that of the asset it is meant to follow" }] : []),
            ...(floor !== null ? [{ label: `Holder lists are read from ${formatUsdAxis(floor)} of 24h volume` }] : []),
            ...(note ? [{ label: note }] : []),
          ]}
        >
          {markDrawn && (
            <span className="flex items-center gap-1.5">
              <BridgeMark />
              Bridged asset
            </span>
          )}
        </Legend>
      }
      door={spotDoor("Markets")}
      skeletonSize={10}
      reserveHeight={720}
      emptyLabel="No token listed"
      {...state}
    >
      {block?.data && (
        <>
          {all.length > 0 && <TokenTools rows={all} list={list} phone={phone} />}
          {all.length === 0 ? (
            <p className="text-[13px] leading-5 text-text-secondary">No token listed</p>
          ) : listed.length === 0 ? (
            <ListInstead
              text={unpaired > 0 ? "No token in a pair matches." : "No token matches."}
              action={
                unpaired > 0
                  ? { label: `Show the ${formatCount(unpaired)} ${unpaired === 1 ? "token" : "tokens"} without a pair that ${unpaired === 1 ? "matches" : "match"}`, onClick: () => list.setFilters({ pair: false }) }
                  : { label: "Clear the search and filters", onClick: () => list.setFilters(NO_TOKEN_FILTERS) }
              }
            />
          ) : phone ? (
            <ul data-token-cards className="-mx-4">
              {shown.map((row) => (
                <PhoneCard
                  key={row.index}
                  head={<TokenCell row={row} mark={marked(row, false)} />}
                  values={[<CardValue key="v" label="Volume, 24h" value={volumeValue(row)} />, <CardValue key="p" label="Price" value={priceValue(row)} />, <CardValue key="c" label="Market cap" value={capOrBasis(row, floor)} words />]}
                />
              ))}
            </ul>
          ) : (
            <div ref={boxRef} className="min-w-0">
              <DataTable caption="The spot tokens" columns={table} rows={shown} rowId={(row) => String(row.index)} rowHeight={38} rowTip={tokenTip} captureRows={10} emptyLabel="No token matches" />
            </div>
          )}
          {all.length > 0 && <ListFoot shown={shown.length} total={listed.length} noun={["token", "tokens"]} hidden={unpaired > 0 ? `${formatCount(unpaired)} without a pair hidden` : undefined} more={more} onMore={list.showMore} />}
        </>
      )}
    </Panel>
  );
});
