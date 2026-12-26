"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatPct } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { type Hip4MarketOutcome, type Hip4MarketPage } from "@/services/hip4";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { Dash, WHOLE_IN_IMAGE } from "../../shared/cells";
import { contractsText } from "../../shared/labels";
import { PriceValue } from "../cells";
import { marketNumber, outcomesText, noPriceLine, WHY } from "../labels";
import { anyPrice, drawnOutcomes, outcomeName } from "../model";

const pick = (page: Hip4MarketPage) => page.outcomes;
const EXPECTED = ["hyperliquid"] as const;
/** Outcomes a desktop table draws before "Show all". */
const FIRST_ROWS = 10;

/** The outcome's name as the button that chooses it: the book, the price history and their names follow. */
function Choose({ row, rank, chosen, onChoose, wrap = false }: { row: Hip4MarketOutcome; rank: number; chosen: boolean; onChoose: (id: number) => void; wrap?: boolean }) {
  const name = outcomeName(row);
  return (
    <button
      type="button"
      data-outcome={row.outcomeId}
      aria-pressed={chosen}
      onClick={() => onChoose(row.outcomeId)}
      title={name}
      className={cn(
        "focus-ring inline-flex min-h-7 min-w-0 max-w-full items-center gap-2 rounded-control border px-2 text-left leading-[18px] max-[760px]:min-h-11",
        chosen ? "border-border-strong bg-surface-3 font-semibold text-text-primary" : "border-transparent text-text-primary hover:bg-surface-2"
      )}
    >
      <span aria-hidden className="mono shrink-0 text-[12px] text-text-tertiary">
        {rank}
      </span>
      <span className={cn("min-w-0", wrap ? "break-words" : "truncate")}>{name}</span>
    </button>
  );
}

const contracts = (row: Hip4MarketOutcome, end = true) => (row.contracts24h === null ? <Dash why={WHY.contracts} end={end} /> : <span>{contractsText(row.contracts24h)}</span>);
const share = (row: Hip4MarketOutcome, end = true) => (row.share === null ? <Dash why={WHY.share} end={end} /> : <span>{formatPct(row.share)}</span>);

/**
 * The outcomes of a question, the most traded first: each one's last trade of its Yes side, its contracts of 24 hours and
 * its part of the market's. No price column once the market has closed. The sum of the prices is never given: it says why.
 * Choosing an outcome drives the book and the price history.
 */
export function OutcomesPanel({ read, chosen, onChoose }: { read: ReadState<Hip4MarketPage>; chosen: number | null; onChoose: (id: number) => void }) {
  const phone = useIsPhone();
  const [all, setAll] = useState(false);
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const head = read.data?.head.data ?? null;
  const block = read.data?.outcomes ?? null;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? null;
  const rows = useMemo(() => drawnOutcomes(data?.rows ?? [], chosen), [data, chosen]);
  const closed = head?.state === "awaiting";
  // A column with no figure on any row is not drawn; the legend says why.
  const priced = !closed && anyPrice(rows);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const rankOf = (row: Hip4MarketOutcome) => rows.indexOf(row) + 1;
  const columns: Array<FitColumn<Hip4MarketOutcome>> = [
    { id: "outcome", header: "Outcome", width: "minmax(180px,2.4fr)", need: 180, fold: 0, cell: (row) => <Choose row={row} rank={rankOf(row)} chosen={row.outcomeId === chosen} onChoose={onChoose} /> },
    ...(!priced ? [] : [{ id: "price", header: "Last price, Yes", width: "minmax(112px,0.8fr)", need: 112, fold: 0, numeric: true, cell: (row: Hip4MarketOutcome) => <PriceValue price={row.sides[0].price} readAt={readAt} /> }]),
    { id: "contracts", header: "Contracts, 24h", width: "minmax(104px,0.7fr)", need: 104, fold: 0, numeric: true, cell: (row) => contracts(row) },
    { id: "share", header: "Share", width: "minmax(64px,0.5fr)", need: 64, fold: 1, numeric: true, cell: (row) => share(row) },
  ];
  const fitted = fitColumns(columns, boxWidth);
  // The chosen outcome is never behind "Show all".
  const chosenHidden = rows.findIndex((row) => row.outcomeId === chosen) >= FIRST_ROWS;
  const shown = all || chosenHidden ? rows : rows.slice(0, FIRST_ROWS);

  const other = data?.rows.find((row) => row.fallback);
  const legend = [
    { label: "Choose an outcome for its book and price history" },
    closed ? { label: "No price after the closing time" } : { label: priced ? "A last price is what a trade paid, not a probability" : noPriceLine(rows[0]?.sides[0].price.reason ?? null) },
    ...(other && !rows.includes(other) ? [{ label: "Other: no contract traded in 24 hours" }] : []),
  ];
  const named = head?.namedOutcomes ?? null;

  return (
    <Panel
      id="hip4-market-outcomes"
      title="Outcomes"
      suffix={phone || named === null ? undefined : `${named} named, and Other`}
      capture={{ filename: "hip4-market-outcomes", claim: head ? `${marketNumber(head)} · ${outcomesText(rows.length)} by contracts.` : undefined }}
      figures={
        data?.sum &&
        priced && (
          <Figures>
            <Figure label="Sum of prices" size="sm" value={<NoData reason={WHY.sumBooks.reason} />} sub={WHY.sumBooks.words} />
          </Figures>
        )
      }
      legend={<Legend items={legend} />}
      emptyLabel="No outcome"
      skeletonSize={3}
      reserveHeight={160}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => String(row.outcomeId)}
          title="Outcomes"
          description="The outcomes of the market, the most traded first."
          card={(row) => (
            <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
              <div className="-ml-2 flex min-w-0 text-[14px]">
                <Choose row={row} rank={rankOf(row)} chosen={row.outcomeId === chosen} onChoose={onChoose} wrap />
              </div>
              <div className={cn("mt-1.5 grid gap-x-3", priced ? "grid-cols-3" : "grid-cols-2")}>
                {priced && <CardValue label="Last price, Yes" value={<PriceValue price={row.sides[0].price} readAt={readAt} end={false} />} />}
                <CardValue label="Contracts, 24h" value={contracts(row, false)} />
                <CardValue label="Share" value={share(row, false)} />
              </div>
            </li>
          )}
        />
      ) : (
        <div ref={boxRef} className={WHOLE_IN_IMAGE}>
          <DataTable caption="Outcomes of the market" columns={fitted} rows={shown} rowId={(row) => String(row.outcomeId)} rowHeight={38} captureRows={10} emptyLabel="No outcome" />
          {shown.length < rows.length && (
            <div data-capture-hide className="mt-3 flex items-center gap-3 text-[12px] leading-4 text-text-secondary">
              <span>{`Showing ${formatCount(shown.length)} of ${formatCount(rows.length)}`}</span>
              <button type="button" onClick={() => setAll(true)} className="focus-ring ml-auto inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2">
                {`Show all ${formatCount(rows.length)}`}
              </button>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
