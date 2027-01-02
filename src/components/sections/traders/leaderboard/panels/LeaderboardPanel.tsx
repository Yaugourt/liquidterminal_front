"use client";

import { useEffect, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { cn } from "@/lib/utils";
import { FILE_WINDOWS, LEADERBOARD_SORTS, type LeaderboardQuery, type LeaderboardRow, type LeaderboardTable, type TradersLeaderboard } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AddressCell } from "../../shared/AddressCell";
import { ChoiceSegment } from "../../shared/ChoiceSegment";
import { clockText, countText, pctSignedText, pctText, signedUsdText, stampText, usdText, vaultsMissing, WINDOW_SHORT, WINDOW_TEXT } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { measureOf, populationText, rankQuestion, SEARCH_PATTERN, SORT_TEXT, SOURCE_TEXT, sortReason, windowReason } from "../model";
import { RankColumns } from "./RankColumns";
import type { LeaderboardRead } from "../read";

const pick = (answer: TradersLeaderboard) => answer.table;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
/** The table draws its own line when a search finds nothing, so the controls stay. */
const isEmpty = () => false;

const NOT_LISTED = "This address is not in Hyperliquid's ranking file";
const SIGNED = (value: number) => <span className={value >= 0 ? "text-up" : "text-down"}>{signedUsdText(value)}</span>;

/** The columns of a ranking, the measure it is sorted by drawn as a bar against the longest row shown. On a phone, the address alone. */
export function leaderboardColumns(table: LeaderboardTable, phone = false): DataTableColumn<LeaderboardRow>[] {
  const w = WINDOW_SHORT[table.window];
  const account = `Account, ${clockText(table.accountReadAt)}`;
  const accountCell = (row: LeaderboardRow) => (row.account === null ? <NoData reason={NOT_LISTED} /> : usdText(row.account));
  const signed = table.sort !== "volume" && table.sort !== "value";
  const longest = Math.max(Number.MIN_VALUE, ...table.rows.map((row) => Math.abs(measureOf(row, table.sort))));
  const bar = (row: LeaderboardRow) => {
    const value = measureOf(row, table.sort);
    return <BarCell segments={[{ value: Math.abs(value), tone: signed ? (value >= 0 ? "up" : "down") : "hip3" }]} max={longest} />;
  };
  const head: DataTableColumn<LeaderboardRow>[] = [
    { id: "rank", header: "#", width: "36px", numeric: true, cell: (row) => String(row.rank) },
    { id: "address", header: "Address", width: phone ? "minmax(104px,1fr)" : "minmax(150px,auto)", cell: (row) => <AddressCell address={row.address} name={row.name} vault={phone ? null : row.vault} showName={!phone} /> },
    { id: "bar", header: SORT_TEXT[table.sort], width: "minmax(80px,1fr)", captureHide: true, cell: bar },
  ];
  if (table.source === "listed") {
    return [
      ...head,
      { id: "result", header: `Result, ${w}`, width: "100px", numeric: true, cell: (row) => SIGNED(row.result) },
      { id: "volume", header: `Volume, ${w}`, width: "96px", numeric: true, cell: (row) => usdText(row.volume) },
      { id: "roi", header: `ROI, ${w}`, width: "88px", numeric: true, cell: (row) => (row.roi === null ? <NoData reason={row.roiReason ?? "No return for this account"} /> : pctSignedText(row.roi)) },
      { id: "account", header: account, width: "124px", numeric: true, cell: accountCell },
    ];
  }
  return [
    ...head,
    { id: "result", header: `Net, ${w}`, width: "96px", numeric: true, cell: (row) => SIGNED(row.result) },
    { id: "volume", header: `Volume, ${w}`, width: "92px", numeric: true, cell: (row) => usdText(row.volume) },
    { id: "trades", header: "Trades", width: "80px", numeric: true, cell: (row) => (row.fills === null ? <NoData reason="Not given by the data source" /> : countText(row.fills)) },
    { id: "winRate", header: "Win rate", width: "72px", numeric: true, cell: (row) => (row.winRate === null ? <NoData reason={row.winRateReason ?? "Not given by the data source"} /> : pctText(row.winRate)) },
    { id: "perVolume", header: "Net / volume", width: "92px", numeric: true, cell: (row) => (row.netPerVolume === null ? <NoData reason="No volume in the window" /> : pctSignedText(row.netPerVolume)) },
    { id: "account", header: account, width: "124px", numeric: true, cell: accountCell },
  ];
}

/**
 * The Leaderboard: one source at a time, never mixed in a rank. "Listed accounts" are the rows of Hyperliquid's ranking
 * file, sorted and searched by the API (gains and losses alike, ROI above its floor only). "All addresses" is the data
 * source's ranking of every address that traded, its first 100 of a window, by net result or volume. Each row has one
 * account value, the file's, with the time the file was read in the column head. The address is the link to the wallet
 * tracker; a name is shown only from the file, with its source. In Charts the same rows are drawn as columns, under the
 * same choices.
 */
export function LeaderboardPanel({ read, query, onQuery, step, phone }: { read: LeaderboardRead; query: LeaderboardQuery; onQuery: (change: Partial<LeaderboardQuery>) => void; step: number; phone: boolean }) {
  const form = useTwin("table");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.table ?? null;
  const table = block?.data ?? null;
  const glance = read.data?.glance.data ?? null;
  const [text, setText] = useState(query.q);
  const typed = text.trim().toLowerCase();
  const searchable = typed === "" || SEARCH_PATTERN.test(typed);

  useEffect(() => {
    if (!searchable || typed === query.q) return;
    const timer = setTimeout(() => onQuery({ q: typed }), 300);
    return () => clearTimeout(timer);
  }, [typed, searchable, query.q, onQuery]);

  const rows = table?.rows ?? [];
  const total = table?.total ?? 0;
  const reach = Math.min(total, table?.max ?? 0);
  const more = table !== null && rows.length < reach;
  const named = rows.some((row) => row.name !== null);
  // The title and the window are those of the rows on screen, not of a choice still on its way.
  const shown = table && read.data ? { source: table.source, window: table.window, sort: table.sort, noVolume: read.data.request.noVolume } : query;
  const w = WINDOW_SHORT[shown.window];

  const tip = (row: LeaderboardRow) =>
    table?.source === "ranked" ? (
      <>
        <TipTitle>{row.address}</TipTitle>
        <TipLine>
          <TipFigure label="Trades (fills)" value={countText(row.fills)} />
          <TipFigure label="Round trips closed" value={countText(row.roundTrips)} />
        </TipLine>
      </>
    ) : null;

  const controls = (
    <div className="flex flex-wrap items-center gap-2 pb-3">
      <ChoiceSegment label="Source" options={(["listed", "ranked"] as const).map((value) => ({ value, label: SOURCE_TEXT[value] }))} value={query.source}
        onChange={(source) => {
          if (source === "ranked") setText("");
          onQuery({ source });
        }}
      />
      <ChoiceSegment
        label="Window"
        options={FILE_WINDOWS.map((value) => {
          const reason = windowReason(query.source, value);
          return { value, label: WINDOW_TEXT[value], available: reason === null, reason };
        })}
        value={query.window}
        onChange={(window) => onQuery({ window })}
      />
      <ChoiceSegment
        label="Order"
        options={LEADERBOARD_SORTS.map((value) => {
          const reason = sortReason(query, value);
          return { value, label: SORT_TEXT[value], available: reason === null, reason };
        })}
        value={query.sort}
        onChange={(sort) => onQuery({ sort })}
      />
      {query.source === "listed" && (
        <>
          <PanelSearch value={text} onChange={setText} placeholder="Search an address" className="max-[760px]:w-full" />
          <button
            type="button"
            aria-pressed={query.noVolume}
            onClick={() => onQuery({ noVolume: !query.noVolume })}
            className={cn("focus-ring inline-flex h-7 items-center gap-2 rounded-control border border-border-subtle px-2.5 text-[12px] leading-4 max-[760px]:h-8", query.noVolume ? "bg-surface-3 text-text-primary" : "bg-surface-2 text-text-secondary hover:text-text-primary")}
          >
            <span aria-hidden className={cn("h-2 w-2 rounded-full", query.noVolume ? "bg-text-primary" : "bg-text-tertiary")} />
            {`No-volume accounts${glance ? ` ${countText(glance.noVolume)}` : ""}`}
          </button>
        </>
      )}
      {!searchable && <span className="text-[12px] leading-4 text-text-secondary">An address or a part of one, in hex</span>}
    </div>
  );

  const foot = table && (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 text-[12px] leading-4 text-text-secondary">
      <span>{`Showing ${countText(rows.length)} of ${countText(total)}`}</span>
      {more && (
        <button type="button" onClick={() => onQuery({ limit: Math.min(reach, query.limit + step) })} className="focus-ring h-7 rounded-control border border-border-subtle bg-surface-2 px-2.5 text-text-primary hover:border-border-strong max-[760px]:h-9">
          {`Show ${Math.min(step, reach - rows.length)} more`}
        </button>
      )}
      {total > table.max && <span>{table.source === "listed" ? `The API gives the first ${table.max} of a choice; search to reach the others` : `The data source gives its first ${table.max}`}</span>}
      {table.source === "ranked" && table.rankedAt && <span>{`Ranking of ${stampText(table.rankedAt)}`}</span>}
    </div>
  );

  return (
    <Panel
      id="traders-leaderboard"
      title={form === "chart" ? rankQuestion(shown) : "Leaderboard"}
      suffix={`${populationText(shown)}, ${w}`}
      capture={{ filename: "traders-leaderboard" }}
      legend={
        <Legend
          items={[
            shown.source === "listed" ? { label: "Result: PnL of the window in Hyperliquid's ranking file" } : { label: "Net: realized result minus fees; Trades: fills" },
            shown.source === "listed" ? { label: glance ? `ROI: accounts from ${usdText(glance.roiFloor.value)} with ${usdText(glance.roiFloor.volume)} of volume` : "ROI: above a floor of value and volume" } : { label: "Net / volume: not a return; win rate from 10 round trips" },
            { label: "Account: value in the ranking file, sub-accounts included" },
            ...(named ? [{ label: "Names: set by the holder, Hyperliquid ranking file" }] : []),
            ...(shown.source === "ranked" ? [{ label: "Search: listed accounts only" }] : []),
            ...(block && vaultsMissing(block.reasons) ? [{ label: "Vault marks not read" }] : []),
          ]}
        />
      }
      door={{ label: "Activity", href: "/traders/activity" }}
      emptyLabel="No account is ranked"
      skeletonSize={10}
      {...state}
    >
      {controls}
      {table && rows.length === 0 ? (
        <p className="py-6 text-[12px] leading-4 text-text-secondary">{query.q ? `No listed account matches "${query.q}" in this window.` : "No account in this choice."}</p>
      ) : table ? (
        <Twin
          form={form}
          chart={<RankColumns table={table} />}
          table={
            phone ? (
              <PhoneCards
                rows={rows}
                rowId={(row) => row.address}
                title="Leaderboard"
                description={`${SOURCE_TEXT[table.source]}, ${w}, ${SORT_TEXT[table.sort].toLowerCase()}.`}
                card={(row) => (
                  <PhoneCard
                    head={
                      <>
                        <span className="mono shrink-0 text-text-secondary">{row.rank}</span>
                        <AddressCell address={row.address} name={row.name} vault={row.vault} />
                      </>
                    }
                    values={[
                      <CardValue key="r" label={table.source === "listed" ? "Result" : "Net"} value={signedUsdText(row.result)} />,
                      <CardValue key="v" label="Volume" value={usdText(row.volume)} />,
                      table.source === "listed" ? (
                        <CardValue key="a" label="ROI" value={row.roi === null ? <NoData reason={row.roiReason ?? "No return"} /> : pctSignedText(row.roi)} />
                      ) : (
                        <CardValue key="t" label="Trades" value={countText(row.fills)} />
                      ),
                    ]}
                  />
                )}
              />
            ) : (
              <DataTable caption={`Leaderboard, ${SOURCE_TEXT[table.source].toLowerCase()}, ${w}`} columns={leaderboardColumns(table)} rows={rows} rowId={(row) => row.address} rowHeight={32} rowTip={table.source === "ranked" ? tip : undefined} captureRows={10} />
            )
          }
        />
      ) : null}
      {foot}
    </Panel>
  );
}
