"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useViewRows } from "@/components/socle/PanelView";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { SplitBar } from "@/components/socle/SplitBar";
import { TrackButton } from "@/components/socle/TrackButton";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { PfPayer, PfPayers, PriorityFeesOverview } from "@/services/priority-fees";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, hypeText, payerSplit, shareText } from "../model";
import { WINDOW_OPTIONS, type PfRead, type PfWindowKey } from "../read";

const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: PfPayers) => data.rows.length === 0;
/** A bar under this share of the largest is not drawn: a sliver would read as a value. */
const MIN_BAR = 0.01;

/** An address, linked to its explorer page, with the track tool as an icon (never a full button per row). */
export function AddressCell({ address }: { address: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      <Link href={`/explorer/address/${address}`} className="mono focus-ring min-w-0 truncate rounded-control text-text-primary hover:underline" title={address}>
        {truncateAddress(address)}
      </Link>
      <TrackButton address={address} variant="icon" />
    </span>
  );
}

/**
 * The addresses that paid most order priority in the window, and how the window's HYPE splits by rank (1, 2 to 10, 11 to
 * 100, every other payer). The shares of the top 10 and of the first payer are in the glance: here only the split and the
 * rows. Addresses, not people.
 */
export function PayersPanel({ read }: { read: PfRead }) {
  const phone = useIsPhone();
  const pageSize = useViewRows(10, 25);
  const [win, setWin] = useState<PfWindowKey>("24h");
  const pick = (answer: PriorityFeesOverview) => (win === "24h" ? answer.payers24h : answer.payers7d);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data ? pick(read.data).data : null;
  const total = read.data ? (win === "24h" ? read.data.window24h.data?.hype : read.data.window7d.data?.hype) ?? null : null;
  const rows = data?.rows ?? [];
  const max = rows[0]?.hype ?? 0;
  const split = total !== null && total > 0 ? payerSplit(rows, total) : null;
  const rank = (row: PfPayer) => rows.indexOf(row) + 1;

  const columns: DataTableColumn<PfPayer>[] = [
    { id: "rank", header: "#", width: "36px", numeric: true, cell: (row) => String(rank(row)) },
    { id: "payer", header: "Payer", width: "minmax(180px,auto)", cell: (row) => <AddressCell address={row.address} /> },
    { id: "bar", header: "", width: "minmax(80px,1fr)", captureHide: true, cell: (row) => (row.hype >= max * MIN_BAR && max > 0 ? <BarCell segments={[{ value: row.hype, tone: "hip3" }]} max={max} /> : <span aria-hidden />) },
    {
      id: "hype",
      header: "HYPE paid",
      width: "96px",
      numeric: true,
      sortValue: (row) => row.hype,
      cell: (row) => <span className="mono">{hypeText(row.hype)}</span>,
    },
    { id: "fills", header: "Fills", width: "88px", numeric: true, sortValue: (row) => row.fills, cell: (row) => <span className="mono">{countText(row.fills)}</span> },
    { id: "per", header: "HYPE per fill", width: "104px", numeric: true, sortValue: (row) => (row.fills > 0 ? row.hype / row.fills : 0), cell: (row) => <span className="mono">{row.fills > 0 ? hypeText(row.hype / row.fills) : ""}</span> },
  ];

  return (
    <Panel
      id="pf-payers"
      title="Payers"
      suffix={win === "24h" ? `top ${countText(data?.limit ?? 100)}, 24h` : `top ${countText(data?.limit ?? 100)}, 7d`}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={win} onChange={setWin} />}
      capture={{ filename: `priority-payers-${win}` }}
      figures={
        split && (
          <div className="space-y-2">
            <SplitBar
              parts={[
                { value: split.first, tone: "native" },
                { value: split.next, tone: "hip3" },
                { value: split.rest, tone: "up" },
                { value: split.others, tone: "muted" },
              ]}
            />
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5">
              <Legend
                items={[
                  { label: `Rank 1: ${shareText(split.firstShare)}`, tone: "native" },
                  { label: `Ranks 2 to 10: ${shareText(split.top10Share !== null && split.firstShare !== null ? split.top10Share - split.firstShare : null)}`, tone: "hip3" },
                  { label: `Ranks 11 to 100: ${shareText(split.restShare)}`, tone: "up" },
                  { label: `Every other payer: ${shareText(split.othersShare)}`, tone: "muted" },
                ]}
              />
            </div>
          </div>
        )
      }
      legend={<Legend items={[{ label: "Addresses, not people" }, { label: "Shares of the window's whole order priority burn" }]} />}
      emptyLabel="No address paid a priority fee in the window"
      skeletonSize={10}
      reserveHeight={480}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.address}
          title="Payers"
          description="The addresses that paid most order priority in the window."
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <span className="mono shrink-0 text-text-secondary">{rank(row)}</span>
                  <AddressCell address={row.address} />
                </>
              }
              values={[<CardValue key="h" label="HYPE paid" value={hypeText(row.hype)} />, <CardValue key="f" label="Fills" value={countText(row.fills)} />, <CardValue key="p" label="HYPE per fill" value={row.fills > 0 ? hypeText(row.hype / row.fills) : ""} />]}
            />
          )}
        />
      ) : (
        <DataTable caption="The addresses that paid most order priority in the window" columns={columns} rows={rows} rowId={(row) => row.address} rowHeight={32} pageSize={pageSize} captureRows={10} emptyLabel="No address paid a priority fee in the window" />
      )}
    </Panel>
  );
}
