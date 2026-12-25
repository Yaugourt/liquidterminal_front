"use client";

import { useEffect, useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { compactHype, formatCount, truncateAddress } from "@/lib/formatters/numberFormatting";
import { useHip3DexRegistrations, type Hip3DexRegistrationRow, type Hip3DexRegistrations, type Hip3RegistrationStatusFilter } from "@/services/hip3";
import { useReportedRead } from "../../../perpetuals/market/reads";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { useMatchedReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { dateText, instantText } from "../../shared/labels";
import { CAUSE_TEXT } from "../labels";
import { MarketLink } from "../MarketLink";

const pick = (answer: Hip3DexRegistrations) => answer;
const EXPECTED = ["liquidterminal"] as const;
/** Rows on screen at a time. A page of the feed holds 50: Newer and Older step through it 10 rows at a time, then ask for the next page. */
const PAGE_ROWS = 10;

const resultText = (row: Hip3DexRegistrationRow) => (row.status === "ok" ? "Registered" : row.cause === null ? "Failed" : `Failed: ${CAUSE_TEXT[row.cause]}`);
const gasText = (row: Hip3DexRegistrationRow) => (row.gasAbs === null ? null : compactHype(row.gasAbs, { decimals: 2 }));
const GAS_WORDS = "The size of the gas the feed gives, in HYPE. The feed signs it (negative since January 2026) and its meaning is not settled, so it is shown unsigned and never added up.";

/** The market of a row: a link to its page when the feed names a DEX, the name as written when it does not. */
const MarketCell = ({ row }: { row: Hip3DexRegistrationRow }) => (row.dex === null ? <span title="The attempt does not name a DEX">{row.market}</span> : <MarketLink id={row.market} />);

/**
 * Every attempt to register a market on the DEX, newest first, from the service's own record of the deploy feed:
 * when, which market, the gas, who signed, the transaction and the result (a failed attempt says why, in plain words).
 * Read when the panel nears the screen and again when the filter or the page changes, never on a timer. A DEX with no
 * attempt on record, or a record that is not read yet, is one line.
 */
export function RegistrationsPanel({ dex }: { dex: string }) {
  const phone = useIsPhone();
  const [status, setStatus] = useState<Hip3RegistrationStatusFilter>("all");
  const [page, setPage] = useState(1);
  // The slice of 10 rows shown inside the page of the feed, so one pager walks the whole record.
  const [slice, setSlice] = useState(0);
  const hook = useHip3DexRegistrations(dex, status, page);
  const read = useMatchedReadState(hook, (answer) => answer.data?.query.status === status && answer.data.page === page);
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = hook.data;
  const data = block?.data ?? null;
  // The counts of the whole record stay on screen while a filter or a page loads, so the switch does not blink.
  const [counts, setCounts] = useState<{ ok: number; failed: number } | null>(null);
  useEffect(() => {
    if (data) setCounts(data.counts);
  }, [data]);
  useReportedRead("registrations", data !== null ? block?.readAt ?? null : null);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const list: FitColumn<Hip3DexRegistrationRow>[] = [
      { id: "time", header: "Time, UTC", width: track(132), need: 132, fold: 0, sortValue: (row) => row.time, cell: (row) => <span title={dateText(row.time)}>{instantText(row.time)}</span> },
      { id: "market", header: "Market", width: track(96), need: 96, fold: 0, firstDirection: "asc", sortValue: (row) => row.market, cell: (row) => <MarketCell row={row} /> },
      { id: "gas", header: "Gas used", width: track(84), need: 84, fold: 4, numeric: true, sortValue: (row) => row.gasAbs, cell: (row) => <span title={GAS_WORDS}>{gasText(row) ?? <NoData reason="The feed gives no gas for this attempt" />}</span> },
      { id: "signer", header: "Signed by", width: track(176), need: 176, fold: 2, cell: (row) => <Wallet address={row.user} /> },
      { id: "hash", header: "Transaction", width: track(112), need: 112, fold: 3, cell: (row) => <span className="mono text-text-secondary" title={row.hash}>{truncateAddress(row.hash)}</span> },
      { id: "result", header: "Result", width: "minmax(130px,1fr)", need: 230, fold: 0, sortValue: (row) => (row.status === "ok" ? "a" : `b${row.cause ?? ""}`), firstDirection: "asc", cell: (row) => <span className={row.status === "failed" ? "block truncate text-text-primary" : "block truncate"} title={row.error ?? undefined}>{row.status === "failed" ? <span className="text-down">{resultText(row)}</span> : resultText(row)}</span> },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [phone, boxWidth]);

  const none = counts !== null && counts.ok + counts.failed === 0;
  const unavailable = block !== null && block.status === "unavailable";
  if (unavailable) {
    const waiting = block.reasons.includes("HIP3_REGISTRATIONS_UNAVAILABLE");
    return (
      <StatusLine title="Registrations are not read" action={{ label: "Retry", onClick: hook.refetch }}>
        {waiting ? "The service has no record of the registrations yet. It is read again by itself." : "The record of registrations did not come back."}
      </StatusLine>
    );
  }
  if (none && data !== null) return <StatusLine title="No registration on record">{`No attempt to register a market on ${dex} is in the record the service keeps.`}</StatusLine>;

  const pageRows = data?.rows ?? [];
  const slices = Math.max(1, Math.ceil(pageRows.length / PAGE_ROWS));
  const rows = pageRows.slice(slice * PAGE_ROWS, (slice + 1) * PAGE_ROWS);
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
  const control = (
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
        <TipFigure label="Transaction" value={truncateAddress(row.hash)} />
        {row.reserve && <TipFigure label="Kind" value="Reserve deployment" />}
        {row.dexSchema && <TipFigure label="First market of the DEX" value="Yes" />}
      </TipLine>
    </>
  );
  const legend = (
    <Legend
      items={[
        { label: "Gas in HYPE, as the feed gives it" },
        ...(data?.truncated ? [{ label: "Older attempts are not kept" }] : []),
      ]}
    />
  );

  return (
    <Panel
      id="hip3-dex-registrations"
      title="Registrations"
      suffix="every attempt"
      control={control}
      controlWraps
      legend={legend}
      capture={{ filename: `hip3-dex-${dex}-registrations`, claim: counts ? `${formatCount(counts.ok)} markets were registered on ${dex} and ${formatCount(counts.failed)} attempts failed.` : undefined }}
      emptyLabel="No attempt matches"
      skeletonSize={6}
      reserveHeight={300}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => `${row.hash}-${row.market}`}
          title={`Registrations on ${dex}`}
          description="Every attempt to register a market on this DEX, newest first."
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <MarketCell row={row} />
                  <span className="ml-auto text-[12px] text-text-secondary">{instantText(row.time)}</span>
                </>
              }
              values={[<CardValue key="r" label="Result" words value={resultText(row)} />, <CardValue key="g" label="Gas used" value={gasText(row) ?? <NoData reason="The feed gives no gas for this attempt" />} />, <CardValue key="s" label="Signed by" value={<Wallet address={row.user} />} />]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption={`Registrations on ${dex}`} columns={columns} rows={rows} rowId={(row) => `${row.hash}-${row.market}`} rowHeight={32} rowTip={tip} captureRows={10} emptyLabel="No attempt matches" />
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
