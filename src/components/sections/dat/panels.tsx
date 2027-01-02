"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Panel, type PanelProps } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { PanelView } from "@/components/socle/panel-view";
import { ChartFill, ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import { cn } from "@/lib/utils";
import type { DatOverview } from "@/services/dat";
import { Key } from "../hype/shared/ink";
import { NoData } from "../perpetuals/shared/checkup/NoData";
import { latestRows, statementRows } from "./bits";
import { HOLDING_COLUMNS, NO_MARKET, STATEMENT_COLUMNS, statementTip } from "./columns";
import { FoldTable } from "./FoldTable";
import { amountText, dayText, daySpanText, digitsText, isAbout, priceText, shareText, supplyText, usdText } from "./format";
import { checkedText, HeldCharts } from "./HistoryPanels";
import { heldHistory } from "./history";

export interface DatPanelProps {
  data: DatOverview | null;
  /** The state of the read, and of the market figures for the panels that have some. */
  state: Pick<PanelProps, "status" | "readAt" | "onRetry">;
}

const DATES_NOTE = <span>* The day is not printed beside the figure: it comes from a footnote, from another line of the table, or from the release</span>;

/**
 * A figure over its label. The first one takes the whole width of a phone, the others go two by two. The figure alone asks
 * for a width (the texts wrap in it), and keeps a margin in the image, where the sides of a panel have none.
 */
function Tile({ label, value, note, wide = false }: { label: string; value: ReactNode; note: ReactNode; wide?: boolean }) {
  return (
    <div className={cn("border-l border-t border-border-subtle px-[max(var(--pin),12px)] pb-4 pt-3 first:pl-[var(--pin)] max-[760px]:px-4 max-[760px]:first:pl-4", wide && "max-[1180px]:col-span-2")}>
      <span className="block w-0 min-w-full text-[12px] leading-4 text-text-secondary">{label}</span>
      <b className="mono mt-1.5 flex h-9 items-center gap-1.5 whitespace-nowrap text-[26px] font-medium tracking-[-0.02em] max-[760px]:h-8 max-[760px]:text-[21px]">{value}</b>
      <span className="block w-0 min-w-full text-[12px] leading-4 text-text-secondary">{note}</span>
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
        <div className="mt-3 min-w-min overflow-hidden border-b border-border-subtle">
          <div className="-ml-px grid grid-cols-[repeat(5,minmax(max-content,1fr))] max-[1180px]:grid-cols-2">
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

/** The panel's title: the charts alone, in Charts, keep the question they answer. */
export const statementsTitle = (view: PanelView) => (view === "charts" ? "Is each company adding HYPE?" : "Every statement");

/**
 * Every statement: what each company states over time as small charts, then one row a document. The charts in Charts, the
 * rows in Tables, both in All; the company switch picks rows. In the image of All, the rows only: the two do not fit in one.
 */
export function StatementsPanel({ data, state, height }: DatPanelProps & { height: number }) {
  const view = usePanelView();
  const [company, setCompany] = useState("all");
  const held = useMemo(() => (data ? heldHistory(data) : null), [data]);
  const rows = data ? statementRows(data).filter((row) => company === "all" || row.companyId === company) : [];
  const notInImage = view === "both" || undefined;
  return (
    <Panel id="dat-statements" title={statementsTitle(view)} suffix={view === "charts" ? "HYPE stated" : "newest first"} source="liquidterminal" skeletonSize={12} reserveHeight={view === "charts" ? height : 500} {...state}
      control={data && view !== "charts" && <PanelSegment label="Company" options={[{ value: "all", label: "All" }, ...data.companies.map(({ id, ticker }) => ({ value: id, label: ticker }))]} value={company} onChange={setCompany} />}
      capture={view === "charts" ? { filename: "dat-held-over-time" } : {}}
      legend={data && (
        <>
          {held && view !== "tables" && (
            <span data-capture-hide={notInImage} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Key>Dot: the day a figure is stated for. It is held until the next one, and not known in between</Key>
              <Key ink="grey">No figure since</Key>
              <Key>Each scale is its own, from zero</Key>
            </span>
          )}
          {view === "charts" ? (
            <Key>{checkedText(data.checkedOn)}</Key>
          ) : (
            <>
              <span>Change: against the previous day the company gives a figure for</span>
              <span>same day: another document gives the figure kept for that day</span>
              {DATES_NOTE}
              <span data-capture-hide className="text-warning">{`Amber: older than ${data.oldAfterDays} days`}</span>
              <span>{`Kept by hand from public documents, last checked ${dayText(data.checkedOn)}`}</span>
            </>
          )}
        </>
      )}
    >
      {data && (
        <>
          {held && (
            <ChartPart>
              <div data-capture-hide={notInImage} className={cn("flex min-h-0 flex-1 flex-col", view === "both" && "pb-6")}>
                <ChartFill height={height}>{(tall) => <HeldCharts held={held} height={tall} />}</ChartFill>
              </div>
            </ChartPart>
          )}
          <TablePart>
            <FoldTable caption="Every statement" columns={STATEMENT_COLUMNS} rows={rows} rowId={(row) => row.id} rowHeight={38} rowTip={statementTip} />
          </TablePart>
        </>
      )}
    </Panel>
  );
}
