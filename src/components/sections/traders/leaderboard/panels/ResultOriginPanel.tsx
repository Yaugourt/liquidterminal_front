"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { PanelStatus } from "@/components/socle/panel-state";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { useAccountPortfolios, type FileWindow, type LeaderboardRow, type LeaderboardSource, type ResultOrigin } from "@/services/traders";
import { AddressCell } from "../../shared/AddressCell";
import { signedUsdText, usdText, WINDOW_SHORT } from "../../shared/labels";

/** Accounts asked: each is one request of the visitor's browser (weight 20 of their own 1,200 a minute). */
export const ORIGIN_ACCOUNTS = 5;

/** A part of exactly nothing carries no sign. */
const partText = (value: number) => (value === 0 ? usdText(0) : signedUsdText(value));

interface OriginRow {
  account: LeaderboardRow;
  origin: ResultOrigin;
}

const PATH_WIDTH = 120;
const PATH_HEIGHT = 28;

/** The running result over the window, from zero, on its own scale: its shape only, by the time of each point (they are not evenly spaced). */
function ResultPath({ path }: { path: ResultOrigin["path"] }) {
  if (path.length < 2) return null;
  const from = path[0].time;
  const span = path[path.length - 1].time - from || 1;
  const low = Math.min(0, ...path.map((point) => point.value));
  const high = Math.max(0, ...path.map((point) => point.value));
  const x = (time: number) => 1 + ((time - from) / span) * (PATH_WIDTH - 2);
  const y = (value: number) => 2 + (PATH_HEIGHT - 4) * (1 - (value - low) / (high - low || 1));
  return (
    <svg width={PATH_WIDTH} height={PATH_HEIGHT} viewBox={`0 0 ${PATH_WIDTH} ${PATH_HEIGHT}`} aria-hidden className="block">
      <line x1={0} x2={PATH_WIDTH} y1={y(0)} y2={y(0)} className="stroke-border-strong" strokeWidth={1} strokeDasharray="2 3" />
      <polyline points={path.map((point) => `${x(point.time).toFixed(1)},${y(point.value).toFixed(1)}`).join(" ")} fill="none" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" className="stroke-text-primary" />
    </svg>
  );
}

/** Two bars from one zero, on the scale of the whole panel: perpetuals above, the rest of the account under. */
function OriginBars({ origin, max }: { origin: ResultOrigin; max: number }) {
  const bar = (value: number, tone: string) => {
    const size = max > 0 ? (Math.abs(value) / max) * 50 : 0;
    return (
      <span className="relative block h-2 w-full">
        {size >= 0.25 && <i className={`absolute inset-y-0 rounded-[1px] ${tone}`} style={value >= 0 ? { left: "50%", width: `${size}%` } : { right: "50%", width: `${size}%` }} />}
      </span>
    );
  };
  return (
    <span aria-hidden className="relative flex w-full flex-col gap-1">
      <i className="absolute inset-y-[-4px] left-1/2 w-px bg-border-strong" />
      {bar(origin.perps, "bg-text-primary")}
      {bar(origin.outside, "bg-series-1")}
    </span>
  );
}

/**
 * Did the first accounts of the table earn it on perpetuals, or on what they hold: the ranking gives one result for the
 * whole account, Hyperliquid's `portfolio` splits it. Read once by the browser when the panel is on screen; a change
 * of window reads nothing, the four windows are in the same answer.
 *
 * `portfolio` covers the address alone, while the ranking file adds the sub-accounts of a main account to its row: the
 * first of a day can be +$4.6M in the table and -$1.0M here. Reading every sub-account (up to 80 seen, weight 20 each)
 * is out of a visitor's reach, so both results stand side by side and the legend says what each counts.
 */
export function ResultOriginPanel({ accounts, source, window, phone }: { accounts: readonly LeaderboardRow[]; source: LeaderboardSource; window: FileWindow; phone: boolean }) {
  const asked = accounts.slice(0, ORIGIN_ACCOUNTS);
  const hook = useAccountPortfolios(asked.map((row) => row.address));
  const byAddress = new Map((hook.data ?? []).map((read) => [read.address, read]));
  const read = asked.flatMap((account) => byAddress.get(account.address) ?? []);
  const rows: OriginRow[] = asked.flatMap((account) => {
    const origin = byAddress.get(account.address)?.windows[window];
    return origin ? [{ account, origin }] : [];
  });
  const status: PanelStatus = read.length === 0 ? (hook.error && !hook.isLoading ? "error" : "loading") : rows.length === 0 ? "empty" : rows.length < asked.length ? "partial" : "ready";
  const readAt = read.length > 0 ? Math.min(...read.map((one) => one.readAt)) : null;
  const max = Math.max(0, ...rows.flatMap(({ origin }) => [Math.abs(origin.perps), Math.abs(origin.outside)]));
  const outside = rows.filter(({ origin }) => Math.abs(origin.outside) > Math.abs(origin.perps)).length;
  const short = WINDOW_SHORT[window];
  const tone = (value: number) => (value > 0 ? "text-up" : value < 0 ? "text-down" : undefined);

  const columns: DataTableColumn<OriginRow>[] = [
    { id: "address", header: "Address", width: phone ? "104px" : "minmax(120px,1fr)", cell: ({ account }) => <AddressCell address={account.address} name={account.name} vault={phone ? null : account.vault} showName={!phone} /> },
    ...(phone ? [] : [{ id: "path", header: `Path, ${short}`, width: `${PATH_WIDTH}px`, cell: ({ origin }: OriginRow) => <ResultPath path={origin.path} /> }]),
    { id: "bars", header: "Loss, gain", width: phone ? "minmax(56px,2fr)" : "minmax(80px,2fr)", cell: ({ origin }) => <OriginBars origin={origin} max={max} /> },
    ...(phone
      ? []
      : [
          { id: "perps", header: "Perps", width: "80px", numeric: true, cell: ({ origin }: OriginRow) => partText(origin.perps) },
          { id: "outside", header: "Outside perps", width: "96px", numeric: true, cell: ({ origin }: OriginRow) => partText(origin.outside) },
        ]),
    ...(phone
      ? [
          {
            id: "total",
            header: "Alone, in table",
            width: "100px",
            numeric: true,
            cell: ({ account, origin }: OriginRow) => (
              <span className="flex flex-col items-end text-[12px] leading-4">
                <span className={tone(origin.total)}>{partText(origin.total)}</span>
                <span className="text-text-secondary">{partText(account.result)}</span>
              </span>
            ),
          },
        ]
      : [
          { id: "total", header: "Address alone", width: "96px", numeric: true, cell: ({ origin }: OriginRow) => <span className={tone(origin.total)}>{partText(origin.total)}</span> },
          { id: "table", header: "In the table", width: "88px", numeric: true, cell: ({ account }: OriginRow) => <span className={tone(account.result)}>{partText(account.result)}</span> },
        ]),
  ];

  return (
    <Panel
      id="traders-result-origin"
      title="Where the result came from"
      suffix={`first ${asked.length} of the table, ${short}`}
      capture={{ filename: "traders-result-origin" }}
      figures={
        rows.length > 0 && (
          <Figures>
            <Figure label="Mostly outside perps" value={`${outside} of ${rows.length}`} sub="addresses, alone" />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Perps", tone: "native" },
            { label: "Outside perps: result of the address less its perps", tone: "hip3" },
            { label: "One scale for the bars" },
            ...(phone ? [] : [{ label: "Path: running result, each on its own scale" }]),
            { label: source === "listed" ? "In the table: with the sub-accounts, not split here" : "In the table: realized result minus fees" },
            { label: "Read later than the table" },
          ]}
        />
      }
      source="hyperliquid"
      readAt={readAt}
      status={status}
      onRetry={hook.refetch}
      emptyLabel="Hyperliquid gives no history for these accounts over this window"
      skeletonSize={ORIGIN_ACCOUNTS}
      reserveHeight={260}
    >
      <DataTable
        caption={`Result of the first accounts of the table, ${short}, on perpetuals and outside`}
        columns={columns}
        rows={rows}
        rowId={({ account }) => account.address}
        rowHeight={38}
        rowTip={({ account, origin }) => (
          <>
            <TipTitle>{truncateAddress(account.address)}</TipTitle>
            <TipLine>
              <TipFigure label="Perps" value={partText(origin.perps)} />
              <TipFigure label="Outside" value={partText(origin.outside)} />
            </TipLine>
          </>
        )}
      />
    </Panel>
  );
}
