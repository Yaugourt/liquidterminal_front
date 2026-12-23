"use client";

import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCompactAxis } from "./axis";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import { BarChart, type BarSlot } from "./BarChart";
import { dayText, dayYearText, hypeText, priceText, stampText, usdText } from "./format";
import { Key } from "./ink";

/** A day of the fund's buying on a time axis: read, not read (with its reason), or in progress. */
export interface FundSlot {
  day: string;
  read: { usd: number; hype: number; fills: number; readAt: number } | null;
  reason?: string;
  running?: boolean;
}

export type FundMeasure = "usd" | "hype";

/** What the fund bought each day: the same drawing on the Overview and on Buybacks. */
export function FundBars({ slots, measure, label, height }: { slots: readonly FundSlot[]; measure: FundMeasure; label: string; height?: number }) {
  const bars: BarSlot[] = slots.map((slot) => ({ key: slot.day, mark: dayText(slot.day), gap: slot.read === null, running: slot.running, stacks: [[{ value: slot.read?.[measure] ?? 0, ink: "violet" }]] }));
  return (
    <BarChart
      slots={bars}
      label={label}
      axisText={measure === "usd" ? formatUsdAxis : formatCompactAxis}
      totalText={measure === "usd" ? usdText : hypeText}
      height={height}
      tip={(index) => {
        const { day, read, reason, running } = slots[index];
        return (
          <>
            <TipTitle>{dayYearText(day)}{running ? ", in progress" : ""}</TipTitle>
            {read === null ? (
              <TipLine>{reason ?? "Not read"}</TipLine>
            ) : (
              <>
                <TipLine><TipFigure label="Bought" value={usdText(read.usd)} /></TipLine>
                <TipLine><TipFigure label="HYPE" value={hypeText(read.hype)} /></TipLine>
                {read.hype > 0 && <TipLine><TipFigure label="Average price" value={priceText(read.usd / read.hype)} /></TipLine>}
                <TipLine><TipFigure label="Executions" value={read.fills.toLocaleString("en-US")} /></TipLine>
                <TipLine>Read {stampText(read.readAt)}</TipLine>
              </>
            )}
          </>
        );
      }}
    />
  );
}

export function FundLegend({ slots }: { slots: readonly FundSlot[] }) {
  const reasons = [...new Set(slots.flatMap((slot) => (slot.read === null && slot.reason ? [slot.reason.toLowerCase()] : [])))];
  const count = slots.filter((slot) => slot.read === null).length;
  return (
    <>
      <Key ink="violet">Bought, per UTC day</Key>
      {slots.some((slot) => slot.running) && <Key ink="violet" fill="running">Day in progress</Key>}
      {count > 0 && <Key ink="dim" fill="gap">{`${count} ${count === 1 ? "day" : "days"} not read${reasons.length > 0 ? `: ${reasons.join(", ")}` : ""}`}</Key>}
    </>
  );
}
