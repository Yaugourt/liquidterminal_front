"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { PanelView } from "@/components/socle/panel-view";
import { ChartFill, ChartPart, TablePart, usePanelView, useViewRows } from "@/components/socle/PanelView";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { SplitBar } from "@/components/socle/SplitBar";
import { TrackButton } from "@/components/socle/TrackButton";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { PfPayer, PfPayers, PriorityFeesOverview } from "@/services/priority-fees";
import { Key } from "../../../hype/shared/ink";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { payerDots, PAYERS_TOP } from "../charts-model";
import { countText, hypeText, payerSplit, shareText } from "../model";
import { WINDOW_OPTIONS, type PfRead, type PfWindowKey } from "../read";
import { PayerDotsChart } from "./PayerDotsChart";

const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: PfPayers) => data.rows.length === 0;
/** A bar under this share of the largest is not drawn: a sliver would read as a value. */
const MIN_BAR = 0.01;

/** The panel's title: the chart alone, in Charts, keeps the question it answers. */
export const payersTitle = (view: PanelView) => (view === "charts" ? "Do large payers pay more each time?" : "Payers");

/** An address, linked to its explorer page, with the track tool as an icon (never a full button per row). */
export function AddressCell({ address }: { address: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      <Link href={`/explorer/address/${address}`} className="mono focus-ring min-w-0 truncate rounded-control text-text-primary hover:underline" title={address}>
        {truncateAddress(address)}
      </Link>
      {/* Nothing to press in an image, and taller than its rows. */}
      <span data-capture-hide className="inline-flex shrink-0">
        <TrackButton address={address} variant="icon" />
      </span>
    </span>
  );
}

/**
 * The addresses that paid most order priority in the window, and how the window's HYPE splits by rank (1, 2 to 10, 11 to
 * 100, every other payer). The shares of the top 10 and of the first payer are in the glance: here only the split and the
 * rows. The chart asks of the same rows whether the largest payers pay more each time, or only more often. One window
 * switch for both; in the image of All, the rows only. Addresses, not people.
 */
export function PayersPanel({ read, height }: { read: PfRead; height: number }) {
  const phone = useIsPhone();
  const view = usePanelView();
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
  const payers = useMemo(() => (data ? payerDots(data.rows) : null), [data]);
  const each = view !== "tables" ? payers : null;
  const ranks = view !== "charts" ? split : null;
  // The chart and the table do not fit in one image: the image of All keeps the table.
  const notInImage = view === "both" || undefined;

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
      title={payersTitle(view)}
      suffix={win === "24h" ? `top ${countText(data?.limit ?? 100)}, 24h` : `top ${countText(data?.limit ?? 100)}, 7d`}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={win} onChange={setWin} />}
      controlWraps={view === "charts"}
      capture={{ filename: `priority-payers-${win}` }}
      figures={
        (each || ranks) && (
          <div className="space-y-4">
            {each && (
              <div data-capture-hide={notInImage}>
                <Figures>
                  <Figure label={`${PAYERS_TOP} largest, HYPE a fill`} value={hypeText(each.top.each)} sub={`${hypeText(each.others.each)} for the others`} />
                  <Figure label={`${PAYERS_TOP} largest, fills`} size="sm" value={countText(each.top.fills)} sub={`${countText(each.others.fills)} for the others`} />
                </Figures>
              </div>
            )}
            {ranks && (
              <div className="space-y-2">
                <SplitBar
                  parts={[
                    { value: ranks.first, tone: "native" },
                    { value: ranks.next, tone: "hip3" },
                    { value: ranks.rest, tone: "grey" },
                    { value: ranks.others, tone: "muted" },
                  ]}
                />
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5">
                  <Legend
                    items={[
                      { label: `Rank 1: ${shareText(ranks.firstShare)}`, tone: "native" },
                      { label: `Ranks 2 to 10: ${shareText(ranks.top10Share !== null && ranks.firstShare !== null ? ranks.top10Share - ranks.firstShare : null)}`, tone: "hip3" },
                      { label: `Ranks 11 to 100: ${shareText(ranks.restShare)}`, tone: "grey" },
                      { label: `Every other payer: ${shareText(ranks.othersShare)}`, tone: "muted" },
                    ]}
                  />
                </div>
              </div>
            )}
          </div>
        )
      }
      legend={
        <>
          {each && (
            <span data-capture-hide={notInImage} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Key ink="white">The address that paid most HYPE</Key>
              <Key ink="blue">{`Ranks 2 to ${PAYERS_TOP}`}</Key>
              <Key ink="grey">{`Ranks ${PAYERS_TOP + 1} to ${countText(rows.length)}`}</Key>
              <Key>Dashed: the same HYPE in all</Key>
              <Key>HYPE a fill and fills: the median of each group</Key>
              <Key>Both scales grow by ratio</Key>
            </span>
          )}
          <Legend items={[{ label: "Addresses, not people" }, ...(view !== "charts" ? [{ label: "Shares of the window's whole order priority burn" }] : [])]} />
        </>
      }
      emptyLabel="No address paid a priority fee in the window"
      skeletonSize={10}
      reserveHeight={480}
      {...state}
    >
      {data && (
        <ChartPart>
          <div data-capture-hide={notInImage} className={cn("flex min-h-0 flex-1 flex-col", view === "both" && "pb-4")}>
            {payers ? (
              <ChartFill height={height}>{(tall) => <PayerDotsChart payers={payers} height={tall} />}</ChartFill>
            ) : (
              <p className="py-8 text-center text-[13px] leading-5 text-text-secondary">Too few payers to compare</p>
            )}
          </div>
        </ChartPart>
      )}
      <TablePart>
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
      </TablePart>
    </Panel>
  );
}
