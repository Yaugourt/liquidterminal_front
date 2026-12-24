"use client";

import { useState, type ReactNode } from "react";
import { Panel, type PanelProps } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { cn } from "@/lib/utils";
import type { DatOverview } from "@/services/dat";
import { NoData } from "../perpetuals/shared/checkup/NoData";
import { latestRows, statementRows } from "./bits";
import { HOLDING_COLUMNS, NO_MARKET, STATEMENT_COLUMNS, statementTip } from "./columns";
import { FoldTable } from "./FoldTable";
import { amountText, dayText, daySpanText, digitsText, isAbout, priceText, shareText, supplyText, usdText } from "./format";

export interface DatPanelProps {
  data: DatOverview | null;
  /** The state of the read, and of the market figures for the panels that have some. */
  state: Pick<PanelProps, "status" | "readAt" | "onRetry">;
}

const DATES_NOTE = <span>* The day is not printed beside the figure: it comes from a footnote, from another line of the table, or from the release</span>;

/** A figure over its label. The first one takes the whole width of a phone, the others go two by two. */
function Tile({ label, value, note, wide = false }: { label: string; value: ReactNode; note: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("min-w-0 border-l border-t border-border-subtle px-[var(--pin)] pb-4 pt-3 max-[760px]:px-4", wide && "max-[1180px]:col-span-2")}>
      <span className="block text-[12px] leading-4 text-text-secondary">{label}</span>
      <b className="mono mt-1.5 flex h-9 items-center gap-1.5 whitespace-nowrap text-[26px] font-medium tracking-[-0.02em] max-[760px]:h-8 max-[760px]:text-[21px]">{value}</b>
      <span className="block text-[12px] leading-4 text-text-secondary">{note}</span>
    </div>
  );
}

/** What the sum adds, in one sentence of the panel and of the Report. */
export function mixText({ sum }: DatOverview): string {
  const parts = [
    sum.withLiquidStaking.hype > 0 && `${amountText(sum.withLiquidStaking)} counts liquid staking tokens`,
    sum.notExact.hype > 0 && `${amountText(sum.notExact)} is rounded or approximate in its document`,
  ].filter(Boolean);
  return `It adds statements of different days${parts.length > 0 ? ` and kinds: ${parts.join(", ")}` : ""}. It is not a current total.`;
}

export function GlancePanel({ data, state }: DatPanelProps) {
  const sum = data?.sum;
  const market = data?.market.data;
  const orNone = (text: string) => text || <NoData reason={NO_MARKET} />;
  return (
    <Panel id="dat-glance" title="Treasuries at a glance" source={["liquidterminal", "hyperliquid"]} flush skeleton="kpis" skeletonSize={5} reserveHeight={150} {...state}
      legend={sum && <span className="mt-3 max-w-[110ch] text-[13px] leading-5">{mixText(data)}</span>}
    >
      {sum && (
        <div className="mt-3 overflow-hidden border-b border-border-subtle">
          <div className="-ml-px grid grid-cols-5 max-[1180px]:grid-cols-2">
            <Tile wide label="Sum of latest statements, HYPE" value={<>{isAbout(sum) && <span className="font-sans text-[14px] font-normal tracking-normal text-text-secondary">about</span>}{digitsText(sum)}</>} note={`${sum.companies} companies, ${daySpanText(sum.from, sum.to)}`} />
            <Tile label="Of circulating supply, est." value={orNone(shareText(sum.shareOfCirculating))} note={market ? `of ${supplyText(market.circulating)} HYPE` : "Supply not read"} />
            <Tile label="Of total supply, est." value={orNone(shareText(sum.shareOfTotal))} note={market ? `of ${supplyText(market.total)} HYPE` : "Supply not read"} />
            <Tile label="Value, est." value={orNone(usdText(sum.valueUsd))} note={market ? `at ${priceText(market.priceUsd)}` : "Price not read"} />
            <Tile label="Age of the statements" value={sum.toAgeDays === sum.fromAgeDays ? `${sum.toAgeDays} d` : `${sum.toAgeDays} to ${sum.fromAgeDays} d`} note="since the day of each figure" />
          </div>
        </div>
      )}
    </Panel>
  );
}

export function HoldingsPanel({ data, state }: DatPanelProps) {
  return (
    <Panel id="dat-holdings" title="Declared holdings" suffix="latest statements" source={["liquidterminal", "hyperliquid"]} skeletonSize={3} reserveHeight={180} {...state}
      legend={data && (
        <>
          <span>A statement, not a live balance</span>
          <span>about: rounded or approximate in the document</span>
          <span>est.: at the price and supply of the read</span>
          {DATES_NOTE}
        </>
      )}
    >
      {data && <FoldTable caption="Declared holdings" columns={HOLDING_COLUMNS} rows={latestRows(statementRows(data))} rowId={(row) => row.id} rowHeight={38} rowTip={statementTip} />}
    </Panel>
  );
}

export function StatementsPanel({ data, state }: DatPanelProps) {
  const [company, setCompany] = useState("all");
  const rows = data ? statementRows(data).filter((row) => company === "all" || row.companyId === company) : [];
  return (
    <Panel id="dat-statements" title="Every statement" suffix="newest first" source="liquidterminal" skeletonSize={12} reserveHeight={500} {...state}
      control={data && <PanelSegment label="Company" options={[{ value: "all", label: "All" }, ...data.companies.map(({ id, ticker }) => ({ value: id, label: ticker }))]} value={company} onChange={setCompany} />}
      legend={data && (
        <>
          <span>Change: against the previous day the company gives a figure for</span>
          <span>same day: another document gives the figure kept for that day</span>
          {DATES_NOTE}
          <span className="text-warning">{`Amber: older than ${data.oldAfterDays} days`}</span>
          <span>{`Kept by hand from public documents, last checked ${dayText(data.checkedOn)}`}</span>
        </>
      )}
    >
      {data && <FoldTable caption="Every statement" columns={STATEMENT_COLUMNS} rows={rows} rowId={(row) => row.id} rowHeight={38} rowTip={statementTip} />}
    </Panel>
  );
}
