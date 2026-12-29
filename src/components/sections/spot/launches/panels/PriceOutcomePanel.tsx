"use client";

import { memo, useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { BarCell } from "@/components/socle/RankBar";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotCurrency, SpotLaunches } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { shareText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { bandName, stampText } from "../model";
import { priceClasses, type PriceClass } from "../priceOutcomes";
import type { SpotLaunchesRead } from "../read";

/** The panel stands on the list of sales; the bounds of the bands come with the block of the bands. */
const pick = (answer: SpotLaunches) => answer.sales;
const EXPECTED = ["hyperliquid", "liquidterminal"] as const;
const ERAS: Array<{ value: SpotCurrency; label: string }> = [
  { value: "HYPE", label: "HYPE" },
  { value: "USDC", label: "USDC" },
];

export interface PriceRow extends PriceClass {
  name: string;
}

/** The rows of one era; none without both blocks. */
export function priceRows(data: SpotLaunches, currency: SpotCurrency): PriceRow[] {
  const bands = data.bands.data?.[currency === "HYPE" ? "hype" : "usdc"].bands;
  const sales = data.sales.data?.rows;
  if (!bands || !sales) return [];
  return priceClasses(bands, sales, currency).map((row, index) => ({ ...row, name: bandName(row.band, index, currency) }));
}

/** `22 of 66`: never a share without its counts. */
export const tradedText = (row: PriceRow) => (row.tokens === 0 ? <NoData reason="No token of this band to count" /> : `${formatCount(row.trading)} of ${formatCount(row.tokens)}`);
export const tradedShare = (row: PriceRow) => (row.tokens === 0 ? <NoData reason="No token of this band to count" /> : shareText(row.trading / row.tokens));
const otherStates = (row: PriceRow) => `${formatCount(row.noTrade)} with a pair and no trade, ${formatCount(row.noPair)} with no pair`;

/** A band as a sentence names it: `at the floor`, `for 1,000 HYPE or more`. */
function soldAt(row: PriceRow, currency: SpotCurrency): string {
  if (row.band.kind === "floor") return "at the floor";
  if (row.band.kind === "free") return "for 0 USDC";
  if (row.band.max === null) return `for ${row.name.replace(" or more", "")} ${currency} or more`;
  return `for ${row.name.charAt(0).toLowerCase()}${row.name.slice(1)} ${currency}`;
}

/** The lowest band against the highest, both with a token, in counts. Null when there are not two. */
export function priceSentence(rows: readonly PriceRow[], currency: SpotCurrency): string | null {
  const counted = rows.filter((row) => row.tokens > 0);
  const [low, high] = [counted[0], counted[counted.length - 1]];
  if (!low || !high || low === high) return null;
  return `${formatCount(low.trading)} of the ${formatCount(low.tokens)} tokens sold ${soldAt(low, currency)} traded in the 24 hours before the read, against ${formatCount(high.trading)} of the ${formatCount(high.tokens)} sold ${soldAt(high, currency)}.`;
}

/** The sales no token is tied to, by band, in words; null when there is none. */
export function untiedText(rows: readonly PriceRow[], currency: SpotCurrency): string | null {
  const untied = rows.filter((row) => row.sales > row.tokens);
  if (untied.length === 0) return null;
  return `Not counted, tied to no listed token: ${untied.map((row) => `${formatCount(row.sales - row.tokens)} of the ${formatCount(row.sales)} sales ${soldAt(row, currency)}`).join(", ")}`;
}

function PriceFigures({ rows, currency }: { rows: PriceRow[]; currency: SpotCurrency }) {
  const counted = rows.filter((row) => row.tokens > 0);
  const ends = counted.length > 1 ? [counted[0], counted[counted.length - 1]] : counted;
  return (
    <Figures>
      {ends.map((row) => (
        <Figure key={row.name} label={`Sold ${soldAt(row, currency)}`} value={tradedText(row)} sub={`traded in 24h, ${shareText(row.trading / row.tokens)}`} />
      ))}
    </Figures>
  );
}

/** Of the tokens sold in each price band, how many trade at the read. */
export const PriceOutcomePanel = memo(function PriceOutcomePanel({ read }: { read: SpotLaunchesRead }) {
  const phone = useIsPhone();
  const [currency, setCurrency] = useState<SpotCurrency>("HYPE");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.sales ?? null;
  const rows = useMemo(() => (read.data ? priceRows(read.data, currency) : []), [read.data, currency]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const note = block ? blockNote(block) : null;
  const untied = untiedText(rows, currency);
  const claim = priceSentence(rows, currency) ?? undefined;

  const columns: FitColumn<PriceRow>[] = [
    { id: "band", header: `Paid, ${currency}`, width: track(136, true), need: 136, fold: 0, cell: (row) => <span title={otherStates(row)}>{row.name}</span> },
    { id: "traded", header: "Traded in 24h", width: track(104), need: 104, fold: 0, numeric: true, cell: (row) => <b className="font-medium">{tradedText(row)}</b> },
    {
      id: "share",
      header: "Share",
      width: "minmax(140px,1.4fr)",
      need: 140,
      fold: 0,
      cell: (row) => (
        <span className="flex w-full min-w-0 items-center gap-2">
          <span className="mono w-12 shrink-0 text-right">{tradedShare(row)}</span>
          <span className="min-w-0 flex-1">{row.trading > 0 && <BarCell segments={[{ value: row.trading / row.tokens, tone: "hip3" }]} max={1} />}</span>
        </span>
      ),
    },
  ];

  return (
    <Panel
      id="spot-launches-price-outcome"
      title="Trading by price paid"
      suffix={currency}
      control={<PanelSegment<SpotCurrency> label="Unit paid" options={ERAS} value={currency} onChange={setCurrency} />}
      controlWraps
      capture={{ filename: "spot-launch-trading-by-price", claim }}
      figures={rows.length > 0 && <PriceFigures rows={rows} currency={currency} />}
      legend={
        <Legend
          className="!whitespace-normal"
          items={[
            { label: "Traded in 24h: a pair of the token had volume in the 24 hours before the read" },
            ...(block?.readAt != null ? [{ label: `State of each token at ${stampText(block.readAt)}` }] : []),
            { label: "A count of what happened, not a cause: a band holds sales of different dates" },
            ...(untied ? [{ label: untied }] : []),
            ...(note ? [{ label: note }] : []),
          ]}
        />
      }
      skeletonSize={5}
      reserveHeight={220}
      {...state}
    >
      {rows.length > 0 &&
        (phone ? (
          <ul className="-mx-4">
            {rows.map((row) => (
              <PhoneCard
                key={row.name}
                head={<span className="font-medium">{`${row.name} ${row.band.kind === "range" ? currency : ""}`}</span>}
                values={[<CardValue key="t" label="Traded in 24h" value={tradedText(row)} />, <CardValue key="h" label="Share" value={tradedShare(row)} />]}
              />
            ))}
          </ul>
        ) : (
          <div ref={boxRef} className="min-w-0">
            <DataTable caption={`Tokens trading at the read, by price paid in ${currency}`} columns={fitColumns(columns, boxWidth)} rows={rows} rowId={(row) => row.name} rowHeight={32} />
          </div>
        ))}
    </Panel>
  );
});
