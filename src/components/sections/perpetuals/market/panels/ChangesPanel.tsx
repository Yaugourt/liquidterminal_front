"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { MarketEvent, MarketEventsData, PerpsMarket } from "@/services/perps";
import { CardValue, PhoneCard, PhoneCards } from "../../shared/checkup/PhoneCards";
import { useIsPhone } from "../../shared/checkup/PhoneFold";
import type { ReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { marketText } from "../../shared/labels";
import { eventWords } from "../model";

const pick = (answer: PerpsMarket) => answer.events;
const EXPECTED = ["liquidterminal"] as const;

const whenOf = (ms: number) => `${formatUtcDay(ms)} ${formatUtcClock(ms)}`;

/**
 * The changes the service saw on this market: listing, delisting, a new maximum leverage, isolated-only margin, the
 * open interest cap reached or left. The journal is the service's own: it starts the day it began to watch, which the
 * legend says. The page mounts this panel only when the journal holds a change; an empty journal is one status line
 * (see `PerpetualsMarketPage`), and a journal that has not started says nothing.
 */
export function ChangesPanel({ read, market }: { read: ReadState<PerpsMarket>; market: string }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data: MarketEventsData) => data.rows.length === 0 });
  const data = read.data?.events.data ?? null;
  const columns = useMemo<DataTableColumn<MarketEvent>[]>(
    () => [
      { id: "time", header: "Seen · UTC", width: "auto", firstDirection: "desc", sortValue: (row) => row.time, cell: (row) => whenOf(row.time) },
      { id: "kind", header: "Change", width: "auto", cell: (row) => eventWords(row).label },
      { id: "text", header: "What changed", width: "minmax(240px,1fr)", cell: (row) => eventWords(row).text },
    ],
    []
  );
  const last = data?.rows[0];

  return (
    <Panel
      id="perps-mkt-changes"
      title="Changes"
      suffix="journal"
      emptyLabel={`No change of ${marketText(market)} seen`}
      capture={{ filename: "market-changes", claim: data && last ? `${formatCount(data.rows.length)} changes of ${marketText(market)} on record, the latest: ${eventWords(last).text.toLowerCase()}.` : undefined }}
      legend={data?.since != null && <Legend items={[{ label: `Journal kept by the service since ${whenOf(data.since)} UTC` }, { label: `Newest ${formatCount(data.rows.length)}${data.rows.length >= data.limit ? ` of at most ${formatCount(data.limit)}` : ""}` }]} />}
      skeletonSize={3}
      reserveHeight={160}
      {...state}
    >
      {data &&
        (phone ? (
          <PhoneCards
            rows={data.rows}
            rowId={(row) => `${row.time}-${row.kind}`}
            title="Changes"
            description={`The changes of ${marketText(market)} the service saw, newest first.`}
            card={(row) => <PhoneCard head={<span className="mono text-text-secondary">{whenOf(row.time)}</span>} values={[<CardValue key="t" label={eventWords(row).label} value={eventWords(row).text} words />]} />}
          />
        ) : (
          <DataTable caption={`The changes of ${marketText(market)} the service saw, newest first`} columns={columns} rows={data.rows} rowId={(row) => `${row.time}-${row.kind}`} rowHeight={32} defaultSort={{ column: "time", direction: "desc" }} pageSize={10} emptyLabel="No change" />
        ))}
    </Panel>
  );
}
