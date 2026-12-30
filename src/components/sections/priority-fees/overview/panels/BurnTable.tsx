"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { useViewRows } from "@/components/socle/PanelView";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { PfDay, PfHourly } from "@/services/priority-fees";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { countText, hypeText, shareText, usdText } from "../model";

const notCounted = <NoData reason="The source did not count the fills of this day" />;
const noClose = <NoData reason="No close of HYPE for this day" />;
const noPaying = <NoData reason="No fill paid in the slice" />;

function DayCell({ day }: { day: PfDay }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="mono">{formatUtcDay(day.day)}</span>
      {day.partial && <span className="text-text-secondary">running</span>}
    </span>
  );
}

/** The days of the range, newest first: every figure the source serves of a day, and what a fill paid on average. */
export function BurnDaysTable({ days }: { days: readonly PfDay[] }) {
  const phone = useIsPhone();
  const pageSize = useViewRows(10, 25);
  const rows = useMemo(() => [...days].reverse(), [days]);
  const fills = (day: PfDay) => day.fills ?? null;
  const payers = (day: PfDay) => day.payers ?? null;
  const each = (day: PfDay) => (day.fills ? day.hype / day.fills : null);
  const share = (day: PfDay) => (fills(day) !== null && day.allFills ? (day.fills ?? 0) / day.allFills : null);
  const eachUsd = (day: PfDay) => {
    const hype = each(day);
    return hype === null || day.closeUsd === null ? null : hype * day.closeUsd;
  };
  if (phone)
    return (
      <PhoneCards
        rows={rows}
        rowId={(day) => day.day}
        title="Burn by day"
        description="The order priority burned on each UTC day, newest first."
        card={(day) => (
          <PhoneCard
            head={<DayCell day={day} />}
            values={[
              <CardValue key="h" label="HYPE burned" value={hypeText(day.hype)} />,
              <CardValue key="f" label="Fills that paid" value={fills(day) === null ? notCounted : countText(day.fills)} />,
              <CardValue key="e" label="HYPE a fill" value={each(day) === null ? notCounted : hypeText(each(day))} />,
            ]}
          />
        )}
      />
    );
  const columns: DataTableColumn<PfDay>[] = [
    { id: "day", header: "Day, UTC", width: "minmax(120px,1fr)", sortValue: (day) => day.day, firstDirection: "desc", cell: (day) => <DayCell day={day} /> },
    { id: "hype", header: "HYPE burned", width: "minmax(104px,1fr)", numeric: true, sortValue: (day) => day.hype, cell: (day) => hypeText(day.hype) },
    { id: "usd", header: "Dollars, est.", width: "minmax(104px,1fr)", numeric: true, sortValue: (day) => (day.closeUsd === null ? null : day.hype * day.closeUsd), cell: (day) => (day.closeUsd === null ? noClose : usdText(day.hype * day.closeUsd)) },
    { id: "fills", header: "Fills that paid", width: "minmax(104px,1fr)", numeric: true, sortValue: fills, cell: (day) => (fills(day) === null ? notCounted : countText(day.fills)) },
    { id: "share", header: "Share of all fills", width: "minmax(112px,1fr)", numeric: true, sortValue: share, cell: (day) => (share(day) === null ? notCounted : shareText(share(day))) },
    { id: "payers", header: "Addresses", width: "minmax(88px,1fr)", numeric: true, sortValue: payers, cell: (day) => (payers(day) === null ? notCounted : countText(day.payers)) },
    { id: "each", header: "HYPE a fill", width: "minmax(96px,1fr)", numeric: true, sortValue: each, cell: (day) => (each(day) === null ? notCounted : hypeText(each(day))) },
    { id: "eachUsd", header: "Dollars a fill, est.", width: "minmax(128px,1fr)", numeric: true, sortValue: eachUsd, cell: (day) => (each(day) === null ? notCounted : eachUsd(day) === null ? noClose : usdText(eachUsd(day))) },
  ];
  return <DataTable caption="Order priority burned on each UTC day, newest first" columns={columns} rows={rows} rowId={(day) => day.day} rowHeight={32} pageSize={pageSize} captureRows={12} emptyLabel="No day served in the range" />;
}

type Slice = PfHourly["slices"][number];

/** The slices of the last 24 hours, newest first. */
export function BurnHoursTable({ data }: { data: PfHourly }) {
  const phone = useIsPhone();
  const { hypeUsd } = data;
  const rows = useMemo(() => [...data.slices].reverse(), [data]);
  const span = (slice: Slice) => `${formatUtcClock(slice.start)} to ${formatUtcClock(slice.end)}`;
  const each = (slice: Slice) => (slice.fills > 0 ? slice.hype / slice.fills : null);
  if (phone)
    return (
      <PhoneCards
        rows={rows}
        rowId={(slice) => String(slice.start)}
        title="Burn by hour"
        description="The order priority burned in each slice of the last 24 hours, newest first."
        card={(slice) => (
          <PhoneCard
            head={<span className="mono">{span(slice)}</span>}
            values={[
              <CardValue key="h" label="HYPE burned" value={hypeText(slice.hype)} />,
              <CardValue key="f" label="Fills that paid" value={countText(slice.fills)} />,
              <CardValue key="e" label="HYPE a fill" value={each(slice) === null ? noPaying : hypeText(each(slice))} />,
            ]}
          />
        )}
      />
    );
  const columns: DataTableColumn<Slice>[] = [
    { id: "hour", header: "Slice, UTC", width: "minmax(140px,1fr)", sortValue: (slice) => slice.start, firstDirection: "desc", cell: (slice) => <span className="mono">{span(slice)}</span> },
    { id: "hype", header: "HYPE burned", width: "minmax(104px,1fr)", numeric: true, sortValue: (slice) => slice.hype, cell: (slice) => hypeText(slice.hype) },
    ...(hypeUsd === null ? [] : [{ id: "usd", header: "Dollars, est.", width: "minmax(104px,1fr)", numeric: true, sortValue: (slice: Slice) => slice.hype, cell: (slice: Slice) => usdText(slice.hype * hypeUsd) }]),
    { id: "fills", header: "Fills that paid", width: "minmax(104px,1fr)", numeric: true, sortValue: (slice) => slice.fills, cell: (slice) => countText(slice.fills) },
    { id: "each", header: "HYPE a fill", width: "minmax(96px,1fr)", numeric: true, sortValue: each, cell: (slice) => (each(slice) === null ? noPaying : hypeText(each(slice))) },
  ];
  return <DataTable caption="Order priority burned in each slice of the last 24 hours, newest first" columns={columns} rows={rows} rowId={(slice) => String(slice.start)} rowHeight={32} captureRows={12} emptyLabel="No slice read" />;
}
