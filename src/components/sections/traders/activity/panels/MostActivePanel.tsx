"use client";

import { useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatPoints } from "@/lib/formatters/numberFormatting";
import type { ActiveRow, ActivityHours, ActivityMostActive, TradersActivity } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AddressCell } from "../../shared/AddressCell";
import { countText, usdText, vaultsMissing } from "../../shared/labels";
import { HOURS_OPTIONS, HOURS_TEXT } from "../model";
import type { ActivityRead } from "../read";

const pick = (answer: TradersActivity) => answer.mostActive;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: ActivityMostActive) => data.rows.length === 0;
const PAGE_SCREEN = 20;
const PAGE_PHONE = 10;
/** Over a long window every listed address trades without pause: the last fill is shown up to 12 hours only. */
const LAST_FILL_UP_TO = 12;

/** Fills per minute: one decimal, grouped (the kit's one-decimal number format). */
const perMinute = (value: number) => formatPoints(value);

function columns(hours: number, most: number): DataTableColumn<ActiveRow>[] {
  return [
    { id: "rank", header: "#", width: "36px", numeric: true, cell: (row) => String(row.rank), sortValue: (row) => row.rank, firstDirection: "asc" },
    { id: "address", header: "Address", width: "minmax(150px,auto)", cell: (row) => <AddressCell address={row.address} name={row.name} vault={row.vault} /> },
    { id: "bar", header: "", width: "minmax(80px,1fr)", captureHide: true, cell: (row) => <BarCell segments={[{ value: row.fills, tone: "hip3" }]} max={most} /> },
    { id: "fills", header: "Fills", width: "88px", numeric: true, cell: (row) => countText(row.fills), sortValue: (row) => row.fills },
    { id: "volume", header: "Volume", width: "88px", numeric: true, cell: (row) => usdText(row.volume), sortValue: (row) => row.volume },
    { id: "markets", header: "Markets", width: "72px", numeric: true, cell: (row) => countText(row.markets), sortValue: (row) => row.markets },
    { id: "perMinute", header: "Fills / min", width: "84px", numeric: true, cell: (row) => perMinute(row.fillsPerMinute), sortValue: (row) => row.fillsPerMinute },
    ...(hours <= LAST_FILL_UP_TO
      ? [{ id: "last", header: "Last fill", width: "96px", numeric: true, cell: (row: ActiveRow) => (row.lastFill === null ? <NoData reason="Not given by the data source" /> : formatReadTime(row.lastFill, "clock")), sortValue: (row: ActiveRow) => row.lastFill }]
      : []),
  ];
}

/**
 * The most active addresses of a window, as the data source lists them (at most 100 rows: rows read, never a count of
 * addresses). Fills are executions; fills per minute are over the whole window. The figures are shown, nothing is said
 * about who is behind an address. Each column sorts; the search filters the rows read.
 */
export function MostActivePanel({ read, hours, onHours, phone }: { read: ActivityRead; hours: ActivityHours; onHours: (hours: ActivityHours) => void; phone: boolean }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.mostActive ?? null;
  const data = block?.data ?? null;
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  if (!data) return <Panel id="traders-most-active" title="Most active addresses" skeletonSize={10} {...state} />;
  const q = query.trim().toLowerCase();
  const rows = q ? data.rows.filter((row) => row.address.includes(q) || (row.name ?? "").toLowerCase().includes(q)) : data.rows;
  const named = data.rows.some((row) => row.name !== null);
  const w = HOURS_TEXT[(data.hours as ActivityHours) ?? hours] ?? `${data.hours}h`;
  const phoneRows = all ? rows : rows.slice(0, PAGE_PHONE);

  return (
    <Panel
      id="traders-most-active"
      title="Most active addresses"
      suffix={`fills, ${w}`}
      control={<PanelSegment label="Window" options={HOURS_OPTIONS} value={`${hours}` as `${ActivityHours}`} onChange={(value) => onHours(Number(value) as ActivityHours)} />}
      capture={{ filename: "traders-most-active" }}
      legend={
        <Legend
          items={[
            { label: `${countText(data.rowsRead)} rows read, not a count of addresses` },
            { label: "Fills: executions; per minute over the window" },
            ...(data.hours > LAST_FILL_UP_TO ? [{ label: "Last fill shown for 12 hours or less" }] : []),
            ...(named ? [{ label: "Names: set by the holder, Hyperliquid ranking file" }] : []),
            ...(block && vaultsMissing(block.reasons) ? [{ label: "Vault marks not read" }] : []),
          ]}
        />
      }
      emptyLabel="The data source listed no address for this window"
      skeletonSize={10}
      {...state}
    >
      <div className="pb-3">
        <PanelSearch value={query} onChange={setQuery} placeholder="Search the rows read" className="max-[760px]:w-full" />
      </div>
      {rows.length === 0 ? (
        <p className="py-6 text-[12px] leading-4 text-text-secondary">{`No row read matches "${q}".`}</p>
      ) : phone ? (
        <>
          <PhoneCards
            rows={phoneRows}
            rowId={(row) => row.address}
            title="Most active addresses"
            description={`Rows read for ${w}, by fills.`}
            card={(row) => (
              <PhoneCard
                head={
                  <>
                    <span className="mono shrink-0 text-text-secondary">{row.rank}</span>
                    <AddressCell address={row.address} name={row.name} vault={row.vault} />
                  </>
                }
                values={[<CardValue key="f" label="Fills" value={countText(row.fills)} />, <CardValue key="v" label="Volume" value={usdText(row.volume)} />, <CardValue key="m" label="Markets" value={countText(row.markets)} />]}
              />
            )}
          />
          {!all && rows.length > PAGE_PHONE && (
            <button type="button" onClick={() => setAll(true)} className="focus-ring mt-3 h-9 rounded-control border border-border-subtle bg-surface-2 px-3 text-[12px] text-text-primary">
              {`Show all ${rows.length}`}
            </button>
          )}
        </>
      ) : (
        <DataTable caption={`Most active addresses, ${w}`} columns={columns(data.hours, Math.max(1, ...data.rows.map((row) => row.fills)))} rows={rows} rowId={(row) => row.address} rowHeight={32} pageSize={PAGE_SCREEN} defaultSort={{ column: "fills", direction: "desc" }} />
      )}
    </Panel>
  );
}
