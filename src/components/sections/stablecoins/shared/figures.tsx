"use client";

import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { DailyHistory, Payment, RealSupply, Reserve } from "@/services/stable";
import { DAY_MS, dayMs, dayText, dayYearText, shareText, usdText } from "./format";
import { BarRows, type HeadFigure } from "./HeadFigures";
import { sliceHistory } from "./history";
import { Key, type InkId } from "./ink";
import { accountRows } from "./reserve-table";
import { SeriesChart } from "./SeriesChart";

/** The figures of the head that several Reports of the section draw. */

export const reserveFigure = (reserve: Reserve, source: string): HeadFigure => ({
  id: "reserve",
  caption: `Where the USDC reserve is held, ${dayText(reserve.block.at)}`,
  note: `Balances on HyperEVM. The documentation sets 9 to 1. ${source}`,
  drawing: <BarRows max={reserve.usd} heads={{ label: "Held at", value: "USDC", more: "Share" }} rows={accountRows(reserve).map((row) => ({ id: row.name, label: row.name, parts: [{ value: row.usd, ink: row.ink }], value: usdText(row.usd), more: shareText(row.share) }))} />,
});

/** The ERC-20 supply of each stablecoin, split between its system address (the real supply on HyperCore) and what is free. */
export const erc20Figure = (rows: readonly RealSupply[], inks: Record<RealSupply["symbol"], InkId>, source: string): HeadFigure => ({
  id: "erc20",
  caption: `The ERC-20 supply of ${rows.map((row) => row.symbol).join(" and ")}, at the system address and free on HyperEVM`,
  note: `One unit counted as one dollar. ${source}`,
  drawing: (
    <>
      <BarRows
        heads={{ label: "ERC-20 supply", value: "Total", more: "Free" }}
        rows={rows.map((row) => ({ id: row.symbol, label: row.symbol, parts: [{ value: row.proof.onHyperEvmUnits, ink: inks[row.symbol] }, { value: row.erc20.freeUnits, ink: "dim" }], value: usdText(row.erc20.supplyUnits), more: shareText(row.erc20.freeShareOfErc20) }))}
      />
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] leading-5 text-text-secondary">
        {rows.map((row) => <Key key={row.symbol} ink={inks[row.symbol]}>{`${row.symbol}, at the system address`}</Key>)}
        <Key ink="dim">Free on HyperEVM</Key>
      </div>
    </>
  ),
});

/** The last 90 days of a spot balance, or nothing when the window has fewer than two readings. */
export function spotFigure(symbol: string, history: DailyHistory | null | undefined, ink: InkId, source: string, height = 150): HeadFigure[] {
  const figures = history?.windows.d90;
  const slice = history ? sliceHistory(history, "d90") : null;
  if (!figures || !slice) return [];
  return [
    {
      id: "spot",
      caption: `${symbol} in spot balances, daily, 90 days to ${dayText(dayMs(figures.to.day))}`,
      note: `One reading a UTC day, the highest day marked. The scale does not start at zero.${figures.daysWithoutReading > 0 ? " Hatched: not read." : ""} ${source}`,
      drawing: (
        <SeriesChart
          from={slice.from}
          step={DAY_MS}
          values={slice.values}
          kind="line"
          ink={ink}
          height={height}
          label={`${symbol} in spot balances, 90 days`}
          mark={slice.peakIndex === null ? undefined : { index: slice.peakIndex, text: usdText(figures.peak.value) }}
          tip={(index) => (
            <>
              <TipTitle>{dayYearText(slice.from + index * DAY_MS)}</TipTitle>
              <TipLine>{slice.values[index] === null ? "No reading that day" : <TipFigure label="In spot balances" value={usdText(slice.values[index])} />}</TipLine>
            </>
          )}
        />
      ),
    },
  ];
}

/** The latest payments of the reserve yield, each as `text` writes it. */
export const paymentsFigure = (payments: readonly Payment[], text: (usd: number) => string, source: string): HeadFigure => ({
  id: "payments",
  caption: payments.length > 6 ? "The last 6 payments of the reserve yield" : `The ${payments.length === 1 ? "payment" : `${payments.length} payments`} of the reserve yield`,
  note: `On the day of the payment, UTC. No rate is drawn. ${source}`,
  drawing: <BarRows heads={{ label: "Paid", value: "USDC" }} rows={payments.slice(-6).map((row) => ({ id: String(row.paidAt), label: dayYearText(row.paidAt), parts: [{ value: row.usd, ink: "blue" }], value: text(row.usd) }))} />,
});
