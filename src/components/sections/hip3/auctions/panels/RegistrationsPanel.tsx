"use client";

import { useEffect, useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { PanelSelect } from "@/components/socle/PanelSelect";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { compactHype, formatCount, truncateAddress } from "@/lib/formatters/numberFormatting";
import { useHip3Registrations, type Hip3DexRegistrationRow, type Hip3DexRegistrations, type Hip3RegistrationStatusFilter } from "@/services/hip3";
import { useReportedRead } from "../../../perpetuals/market/reads";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { useMatchedReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { MarketLink } from "../../dex/MarketLink";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { dateText, instantText, pctText } from "../../shared/labels";
import { causeText } from "../labels";
import { columnEmpty } from "../model";

const pick = (answer: Hip3DexRegistrations) => answer;
const EXPECTED = ["liquidterminal"] as const;
/** Rows on screen at a time. A page of the feed holds 50: Newer and Older step through it 10 rows at a time, then ask for the next page. */
const PAGE_ROWS = 10;
/** The "no DEX named" choice of the DEX filter: the attempts whose market name carries no DEX. */
const NO_DEX = "none";
/** The room the result needs so the longest cause ("Failed: Name: capitals and digits only") is written whole. */
const RESULT_NEED = 264;

const resultText = (row: Hip3DexRegistrationRow) => (row.status === "ok" ? "Registered" : row.cause === null ? "Failed" : `Failed: ${causeText(row.cause)}`);
const gasText = (row: Hip3DexRegistrationRow) => (row.gasAbs === null ? null : compactHype(row.gasAbs, { decimals: 2 }));
const GAS_WORDS = "The size of the gas the feed gives, in HYPE. The feed signs it (negative since January 2026) and its meaning is not settled, so it is shown unsigned and never added up.";
const GAS_NONE = "The feed gives no gas for this attempt";

/** The market of a row: a link to its page with its DEX tag when the feed names a DEX, the name as written when it does not. */
function MarketCell({ row }: { row: Hip3DexRegistrationRow }) {
  if (row.dex === null) return <span title="The attempt does not name a DEX">{row.market}</span>;
  const colon = row.market.indexOf(":");
  return (
    <span className="inline-flex min-w-0 max-w-full items-center">
      <MarketLink id={row.market} />
      {colon > 0 && <em className="ml-1.5 shrink-0 rounded-[3px] border border-border-subtle px-1 font-sans text-[12px] not-italic leading-4 text-text-secondary">{row.market.slice(0, colon)}</em>}
    </span>
  );
}

/**
 * Every attempt to register a market, newest first, from the service's own record of the deploy feed: when, which
 * market, the gas, who signed, the transaction and the result (a failed attempt says why, in plain words). Filtered by
 * result and by DEX on the server. Read when the panel nears the screen and again when a filter or the page changes, never
 * on a timer. A column that is empty on every row of a filter (the gas of the failed attempts) folds away; the table never
 * scrolls sideways on a desktop width.
 */
export function RegistrationsPanel({ dexes }: { dexes: readonly string[] }) {
  const phone = useIsPhone();
  const [status, setStatus] = useState<Hip3RegistrationStatusFilter>("all");
  const [dex, setDex] = useState<string>("all");
  const [page, setPage] = useState(1);
  // The slice of 10 rows shown inside the page of the feed, so one pager walks the whole record.
  const [slice, setSlice] = useState(0);
  const dexCode = dex === "all" ? null : dex;
  const hook = useHip3Registrations(status, dexCode, "all", page);
  const read = useMatchedReadState(hook, (answer) => answer.data?.query.status === status && (answer.data.query.dex ?? "all") === dex && answer.data.page === page);
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = hook.data;
  const data = block?.data ?? null;
  // The counts of the whole record stay on screen while a filter or a page loads, so the switch does not blink.
  const [counts, setCounts] = useState<{ ok: number; failed: number } | null>(null);
  useEffect(() => {
    if (data) setCounts(data.counts);
  }, [data]);
  useReportedRead("registrations", data !== null ? (block?.readAt ?? null) : null);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const pageRows = useMemo(() => data?.rows ?? [], [data]);
  const slices = Math.max(1, Math.ceil(pageRows.length / PAGE_ROWS));
  const rows = useMemo(() => pageRows.slice(slice * PAGE_ROWS, (slice + 1) * PAGE_ROWS), [pageRows, slice]);
  const firstRow = data ? (data.page - 1) * data.pageSize + slice * PAGE_ROWS : 0;
  const canNewer = slice > 0 || page > 1;
  const canOlder = slice + 1 < slices || (data !== null && page < data.pages);
  const newer = () => {
    if (slice > 0) return setSlice(slice - 1);
    setPage(page - 1);
    setSlice(Math.max(0, Math.ceil((data?.pageSize ?? PAGE_ROWS) / PAGE_ROWS) - 1));
  };
  const older = () => {
    if (slice + 1 < slices) return setSlice(slice + 1);
    setPage(page + 1);
    setSlice(0);
  };

  const columns = useMemo(() => {
    const list: Array<FitColumn<Hip3DexRegistrationRow> | false> = [
      { id: "time", header: "Time, UTC", width: track(132), need: 132, fold: 0, sortValue: (row) => row.time, cell: (row) => <span title={dateText(row.time)}>{instantText(row.time)}</span> },
      { id: "market", header: "Market", width: track(140), need: 140, fold: 0, firstDirection: "asc", sortValue: (row) => row.market, cell: (row) => <MarketCell row={row} /> },
      !columnEmpty(pageRows, (row) => row.gasAbs) && { id: "gas", header: "Gas used, HYPE", width: track(112), need: 112, fold: 2, numeric: true, sortValue: (row) => row.gasAbs, cell: (row) => <span title={GAS_WORDS}>{gasText(row) ?? <NoData reason={GAS_NONE} />}</span> },
      { id: "signer", header: "Signed by", width: track(176), need: 176, fold: 3, cell: (row) => <Wallet address={row.user} /> },
      { id: "hash", header: "Transaction", width: track(112), need: 112, fold: 4, cell: (row) => <span className="mono text-text-secondary" title={row.hash}>{truncateAddress(row.hash)}</span> },
      status !== "ok" && { id: "result", header: "Result", width: "minmax(130px,1fr)", need: RESULT_NEED, fold: 0, sortValue: (row) => (row.status === "ok" ? "a" : `b${row.cause ?? ""}`), firstDirection: "asc", cell: (row) => <span className="block truncate" title={row.error ?? undefined}>{row.status === "failed" ? <span className="text-down">{resultText(row)}</span> : resultText(row)}</span> },
    ];
    return fitColumns(list.filter((column): column is FitColumn<Hip3DexRegistrationRow> => column !== false), phone ? 0 : boxWidth);
  }, [pageRows, status, phone, boxWidth]);

  const unavailable = block !== null && block.status === "unavailable";
  if (unavailable) {
    const waiting = block.reasons.includes("HIP3_REGISTRATIONS_UNAVAILABLE");
    return (
      <StatusLine title="Registrations are not read" action={{ label: "Retry", onClick: hook.refetch }}>
        {waiting ? "The service has no record of the registrations yet. It is read again by itself." : "The record of registrations did not come back."}
      </StatusLine>
    );
  }
  if (counts !== null && counts.ok + counts.failed === 0 && data !== null && dex === "all" && status === "all") return <StatusLine title="No registration on record">No attempt to register a market is in the record the service keeps.</StatusLine>;

  const dexOptions = [{ value: "all", label: "All DEXs" }, ...dexes.map((code) => ({ value: code, label: code })), { value: NO_DEX, label: "No DEX named" }];
  const control = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <PanelSegment
        label="Attempts shown"
        value={status}
        onChange={(next) => {
          setStatus(next);
          setPage(1);
          setSlice(0);
        }}
        options={[
          { value: "all", label: counts ? `All ${formatCount(counts.ok + counts.failed)}` : "All" },
          { value: "ok", label: counts ? `Registered ${formatCount(counts.ok)}` : "Registered" },
          { value: "failed", label: counts ? `Failed ${formatCount(counts.failed)}` : "Failed" },
        ]}
      />
      <PanelSelect
        label="DEX"
        value={dex}
        onChange={(next) => {
          setDex(next);
          setPage(1);
          setSlice(0);
        }}
        options={dexOptions}
      />
    </div>
  );
  const tip = (row: Hip3DexRegistrationRow) => (
    <>
      <TipTitle>{`${row.market}, ${resultText(row)}`}</TipTitle>
      {row.error !== null && <TipLine>{row.error}</TipLine>}
      <TipLine>
        {row.gasAbs !== null && <TipFigure label="Gas used" value={`${compactHype(row.gasAbs, { decimals: 2 })} HYPE`} />}
        {row.block !== null && <TipFigure label="Block" value={formatCount(row.block)} />}
      </TipLine>
      <TipLine>
        <TipFigure label="Signed by" value={truncateAddress(row.user)} />
        <TipFigure label="Transaction" value={truncateAddress(row.hash)} />
        {row.reserve && <TipFigure label="Kind" value="Reserve deployment" />}
      </TipLine>
    </>
  );
  const shownIds = new Set(columns.map((column) => column.id));
  const legend = (
    <Legend
      items={[
        ...(shownIds.has("gas") ? [{ label: "Gas in HYPE, as the feed gives it" }] : []),
        ...(data?.truncated ? [{ label: "Older attempts are not kept" }] : []),
      ]}
    />
  );
  const since = data?.firstAt != null ? `every attempt, since ${dateText(data.firstAt)}` : "every attempt";

  return (
    <Panel
      id="hip3-auctions-registrations"
      title="Registrations"
      suffix={since}
      control={control}
      controlWraps
      capture={{ filename: "hip3-registrations", claim: counts ? `${formatCount(counts.ok)} markets were registered and ${formatCount(counts.failed)} attempts failed.` : undefined }}
      figures={
        counts && (
          <Figures>
            <Figure label="Registered" value={formatCount(counts.ok)} sub="markets" />
            <Figure label="Failed" size="sm" value={formatCount(counts.failed)} sub={counts.ok + counts.failed > 0 ? `${pctText(counts.failed / (counts.ok + counts.failed))} of ${formatCount(counts.ok + counts.failed)} attempts` : "attempts"} />
          </Figures>
        )
      }
      legend={legend}
      emptyLabel="No attempt matches"
      skeletonSize={6}
      reserveHeight={300}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => `${row.hash}-${row.market}`}
          title="Registrations"
          description="Every attempt to register a market, newest first."
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <MarketCell row={row} />
                  <span className="ml-auto text-[12px] text-text-secondary">{instantText(row.time)}</span>
                </>
              }
              values={[<CardValue key="r" label="Result" words value={resultText(row)} />, <CardValue key="g" label="Gas used" value={gasText(row) ?? <NoData reason={GAS_NONE} />} />]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Registrations" columns={columns} rows={rows} rowId={(row) => `${row.hash}-${row.market}`} rowHeight={32} rowTip={tip} captureRows={10} emptyLabel="No attempt matches" />
        </div>
      )}
      {data && data.total > PAGE_ROWS && (
        <div className="mt-3 flex items-center gap-2 text-[12px] text-text-secondary">
          <button type="button" disabled={!canNewer} onClick={newer} className="focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 font-medium text-text-primary disabled:opacity-45 max-[760px]:h-11">
            Newer
          </button>
          <button type="button" disabled={!canOlder} onClick={older} className="focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 font-medium text-text-primary disabled:opacity-45 max-[760px]:h-11">
            Older
          </button>
          <span>{`${formatCount(firstRow + 1)} to ${formatCount(firstRow + rows.length)} of ${formatCount(data.total)}`}</span>
        </div>
      )}
    </Panel>
  );
}
