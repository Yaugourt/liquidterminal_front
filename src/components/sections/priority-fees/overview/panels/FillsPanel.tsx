"use client";

import { useMemo, useState } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill, ChartPart, TablePart, usePanelView, useViewRows } from "@/components/socle/PanelView";
import { PanelSearch } from "@/components/socle/PanelSearch";
import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { PfFill, PfFills, PriorityFeesOverview } from "@/services/priority-fees";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { bpText, hypeText, median, quantile, rateBp, rateClasses, usdText } from "../model";
import type { PfRead } from "../read";
import { AddressCell } from "./PayersPanel";
import { RateHistogram } from "./RateHistogram";

const EXPECTED = ["hypedexer"] as const;
const pick = (answer: PriorityFeesOverview) => answer.fills;
const isEmpty = (data: PfFills) => data.rows.length === 0;
const BARS = "Bars: how many of these fills paid each rate";
const rowId = (row: PfFill) => `${row.time}-${row.hash ?? ""}-${row.user}-${row.coin}-${row.sz}`;
const clock = (ms: number) => {
  const d = new Date(ms);
  return `${formatUtcClock(ms)}:${String(d.getUTCSeconds()).padStart(2, "0")}`;
};

function MarketCell({ fill }: { fill: PfFill }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="min-w-0 truncate">{fill.coin}</span>
      {fill.liquidation && <span className="shrink-0 rounded-control border border-border-subtle px-1 text-[12px] leading-4 text-down">Liq</span>}
    </span>
  );
}

/**
 * The last 50 fills that paid an order priority fee, newest first: the market, the side, the value, the HYPE paid and the
 * rate it makes of the value (an estimate at the HYPE price of the read), and the payer. The histogram counts the fills by
 * rate class. The dollars column folds when every fill paid less than a cent: the tip of each row still has it. In the
 * image of All, the rows only: the bars and the rows do not fit in one.
 */
export function FillsPanel({ read, height }: { read: PfRead; height: number }) {
  const phone = useIsPhone();
  const view = usePanelView();
  const pageSize = useViewRows(10, 25);
  const [query, setQuery] = useState("");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.fills.data ?? null;
  const hypeUsd = data?.hypeUsd ?? null;
  const all = useMemo(() => data?.rows ?? [], [data]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? all.filter((f) => f.coin.toLowerCase().includes(q) || f.user.toLowerCase().includes(q)) : all;
  }, [all, query]);
  const rates = useMemo(() => all.map((f) => rateBp(f, hypeUsd)).filter((r): r is number => r !== null), [all, hypeUsd]);
  const counts = useMemo(() => rateClasses(rates), [rates]);
  const dollarsFold = hypeUsd === null || all.every((f) => f.hype * hypeUsd < 0.01);
  const noRate = <NoData reason="No HYPE price in this read" />;

  const columns: DataTableColumn<PfFill>[] = [
    { id: "time", header: "Time, UTC", width: "84px", cell: (f) => <span className="mono">{clock(f.time)}</span>, sortValue: (f) => f.time, firstDirection: "desc" },
    { id: "market", header: "Market", width: "minmax(96px,1fr)", cell: (f) => <MarketCell fill={f} /> },
    { id: "side", header: "Side", width: "52px", cell: (f) => <span className={f.side === "B" ? "text-up" : "text-down"}>{f.side === "B" ? "Buy" : "Sell"}</span> },
    { id: "value", header: "Value, USDC", width: "96px", numeric: true, sortValue: (f) => f.notional, cell: (f) => <span className="mono">{formatUsdFigure(f.notional)}</span> },
    { id: "hype", header: "HYPE paid", width: "88px", numeric: true, sortValue: (f) => f.hype, cell: (f) => <span className="mono">{hypeText(f.hype)}</span> },
    ...(dollarsFold ? [] : [{ id: "usd", header: "Dollars, est.", width: "88px", numeric: true, sortValue: (f: PfFill) => f.hype, cell: (f: PfFill) => <span className="mono">{hypeUsd === null ? "" : usdText(f.hype * hypeUsd)}</span> }]),
    { id: "rate", header: "Rate, bp, est.", width: "88px", numeric: true, sortValue: (f) => rateBp(f, hypeUsd), cell: (f) => (hypeUsd === null ? noRate : <span className="mono">{bpText(rateBp(f, hypeUsd))}</span>) },
    { id: "payer", header: "Payer", width: "minmax(170px,1.2fr)", cell: (f) => <AddressCell address={f.user} /> },
  ];

  const middle = median(rates);
  const p90 = quantile(rates, 0.9);
  const top = rates.length ? Math.max(...rates) : null;

  return (
    <Panel
      id="pf-fills"
      title="Fills paying priority"
      suffix={`last ${all.length}`}
      control={view !== "charts" && <PanelSearch value={query} onChange={setQuery} placeholder="Market or payer" />}
      capture={{ filename: "priority-fills" }}
      figures={
        data && (
          <Figures>
            <Figure label="Median rate, bp, est." value={middle === null ? noRate : bpText(middle)} />
            <Figure label="9 in 10 paid under, bp" size="sm" value={p90 === null ? noRate : bpText(p90)} />
            <Figure label="Highest rate, bp" size="sm" value={top === null ? noRate : bpText(top)} />
          </Figures>
        )
      }
      legend={
        <>
          {view === "both" && rates.length > 0 && <span data-capture-hide>{BARS}</span>}
          <Legend
            items={[
              { label: "Rate: HYPE paid at the price of the read, over the value" },
              { label: "Immediate orders (IOC): above 8 bp, no faster, it only breaks ties" },
              { label: "Resting orders (ALO): the rate sets the place in the queue" },
              ...(view === "charts" && rates.length > 0 ? [{ label: BARS }] : []),
              ...(view !== "charts" && dollarsFold && hypeUsd !== null ? [{ label: "Dollars folded: every fill paid under $0.01" }] : []),
            ]}
          />
        </>
      }
      emptyLabel="No fill paid a priority fee"
      skeletonSize={10}
      reserveHeight={520}
      {...state}
    >
      {rates.length > 0 ? (
        <ChartPart>
          <div data-capture-hide={view === "both" || undefined} className={cn("flex min-h-0 flex-1 flex-col", view === "both" && "pb-4")}>
            <ChartFill height={height}>{(tall) => <RateHistogram counts={counts} label="Fills by rate class, basis points" height={tall} />}</ChartFill>
          </div>
        </ChartPart>
      ) : (
        view === "charts" && <p className="py-8 text-center text-[13px] leading-5 text-text-secondary">No HYPE price in this read: the rates cannot be worked out.</p>
      )}
      <TablePart>
        {phone ? (
          <PhoneCards
            rows={rows}
            rowId={rowId}
            title="Fills paying priority"
            description="The last fills that paid an order priority fee, newest first."
            card={(f) => (
              <PhoneCard
                head={
                  <>
                    <span className="mono shrink-0 text-text-secondary">{clock(f.time)}</span>
                    <MarketCell fill={f} />
                  </>
                }
                values={[
                  <CardValue key="h" label="HYPE paid" value={hypeText(f.hype)} />,
                  <CardValue key="v" label="Value, USDC" value={formatUsdFigure(f.notional)} />,
                  <CardValue key="r" label="Rate, bp, est." value={hypeUsd === null ? noRate : bpText(rateBp(f, hypeUsd))} />,
                ]}
              />
            )}
          />
        ) : (
          <DataTable caption="The last fills that paid an order priority fee" columns={columns} rows={rows} rowId={rowId} rowHeight={32} pageSize={pageSize} captureRows={12} emptyLabel="No fill matches the search" />
        )}
      </TablePart>
    </Panel>
  );
}
