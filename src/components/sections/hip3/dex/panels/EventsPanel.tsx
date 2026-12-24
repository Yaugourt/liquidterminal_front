"use client";

import { useEffect, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { useHip3DexEvents, type Hip3DexEvent, type Hip3DexEvents } from "@/services/hip3";
import { useReportedRead } from "../../../perpetuals/market/reads";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { dateText, instantText } from "../../shared/labels";
import { EVENT_KIND_TEXT, eventChange } from "../labels";
import { MarketLink } from "../MarketLink";
import { eventsWords } from "../model";

const pick = (answer: Hip3DexEvents) => answer.events;
const EXPECTED = ["liquidterminal"] as const;
const PAGE_ROWS = 10;

/** What a row is about: the market it names, or the DEX itself. */
const Subject = ({ row }: { row: Hip3DexEvent }) => (row.market === null ? <span className="text-text-secondary">DEX</span> : <MarketLink id={row.market} />);

/**
 * What changed on the DEX and on its markets, newest first, from the service's own journal (at most 50 rows): a listing,
 * a halt, a fee scale or growth mode, a role, a cap, a stake, a leverage. A time is the minute the service first SAW the
 * change, not when it happened, and a change already there when the journal began has no row. A journal that has not
 * started, is switched off, or saw nothing is one line (an empty list of a journal that has not started says nothing).
 */
export function EventsPanel({ dex, onLine }: { dex: string; onLine?: (isLine: boolean) => void }) {
  const phone = useIsPhone();
  const hook = useHip3DexEvents(dex);
  const read = useReadState(hook);
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = hook.data?.events ?? null;
  const data = block?.data ?? null;
  useReportedRead("events", data !== null ? block?.readAt ?? null : null);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const words = block ? eventsWords(block, dateText) : null;
  useEffect(() => {
    if (block !== null) onLine?.(words !== null);
  }, [block, words, onLine]);

  const columns = useMemo(() => {
    const list: FitColumn<Hip3DexEvent>[] = [
      { id: "time", header: "First seen, UTC", width: track(132), need: 132, fold: 0, sortValue: (row) => row.time, cell: (row) => <span title={dateText(row.time)}>{instantText(row.time)}</span> },
      { id: "kind", header: "Change", width: "minmax(150px,1fr)", need: 170, fold: 0, firstDirection: "asc", sortValue: (row) => EVENT_KIND_TEXT[row.kind], cell: (row) => EVENT_KIND_TEXT[row.kind] },
      { id: "subject", header: "Market", width: track(96), need: 96, fold: 0, cell: (row) => <Subject row={row} /> },
      { id: "change", header: "From and to", width: track(170), need: 170, fold: 1, cell: (row) => (eventChange(row) === null ? <span className="text-text-tertiary">No value</span> : <span className="block truncate" title={eventChange(row) ?? undefined}>{eventChange(row)}</span>) },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [phone, boxWidth]);

  if (words) {
    return (
      <StatusLine title={words.title} action={words.retry ? { label: "Retry", onClick: hook.refetch } : undefined}>
        {words.text}
      </StatusLine>
    );
  }
  const rows = data?.rows ?? [];
  const tip = (row: Hip3DexEvent) => (
    <>
      <TipTitle>{EVENT_KIND_TEXT[row.kind]}</TipTitle>
      <TipLine>
        {row.market !== null && <TipFigure label="Market" value={row.market.slice(row.market.indexOf(":") + 1)} />}
        {eventChange(row) !== null && <TipFigure label="Change" value={eventChange(row) as string} />}
      </TipLine>
      <TipLine>
        <TipFigure label="First seen" value={instantText(row.time)} />
        {row.confirmedAt !== null && <TipFigure label="Confirmed" value={instantText(row.confirmedAt)} />}
      </TipLine>
    </>
  );

  return (
    <Panel
      id="hip3-dex-events"
      title="Changes"
      suffix="journal"
      legend={
        <Legend
          items={[
            { label: "Times are when the service first saw the change" },
            ...(data?.since != null ? [{ label: `Journal since ${dateText(data.since)}` }] : []),
            ...(data && data.matching > data.rows.length ? [{ label: `The newest ${formatCount(data.rows.length)} of ${formatCount(data.matching)}` }] : []),
          ]}
        />
      }
      capture={{ filename: `hip3-dex-${dex}-changes`, claim: data ? `${formatCount(data.matching)} changes of ${dex} and its markets are on record${data.since !== null ? ` since ${dateText(data.since)}` : ""}.` : undefined }}
      emptyLabel="No change on record"
      skeletonSize={5}
      reserveHeight={240}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => `${row.time}-${row.kind}-${row.market ?? ""}`}
          title={`Changes of ${dex}`}
          description="What changed on this DEX and its markets, newest first."
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <b className="font-semibold">{EVENT_KIND_TEXT[row.kind]}</b>
                  {row.market !== null && <MarketLink id={row.market} />}
                </>
              }
              values={[<CardValue key="t" label="First seen, UTC" value={instantText(row.time)} />, <CardValue key="c" label="From and to" words value={eventChange(row) ?? "No value"} />]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption={`Changes of ${dex}`} columns={columns} rows={rows} rowId={(row) => `${row.time}-${row.kind}-${row.market ?? ""}`} rowHeight={32} rowTip={tip} pageSize={PAGE_ROWS} captureRows={10} defaultSort={{ column: "time", direction: "desc" }} />
        </div>
      )}
    </Panel>
  );
}
