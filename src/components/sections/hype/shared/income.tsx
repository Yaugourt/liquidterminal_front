"use client";

import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import { INCOME_ORIGINS, type ByOrigin, type IncomeOrigin, type OriginMeta } from "@/services/hype";
import { BarChart, type BarSlot } from "./BarChart";
import { dayText, monthYearText, dayYearText, usdText } from "./format";
import { Key } from "./ink";
import { ORIGIN_INK, ORIGIN_LABEL } from "./labels";

/** One day of the protocol's income, as the charts take it. */
export interface IncomeBarDay {
  day: string;
  byOrigin: ByOrigin;
  missing: readonly IncomeOrigin[];
  totalUsd: number | null;
  totalExcludingReserveUsd: number | null;
}

/** The origins that were never read: they leave the chart, and the legend names them. */
export const originsNotRead = (origins: readonly OriginMeta[]) => origins.filter((meta) => meta.state === "not_read").map((meta) => meta.origin);

/** What the total of a window lacks: the origins with no reading in it. One that starts after the window lacks nothing. */
export function originsLacking(window: { byOrigin: ByOrigin; to: string }, origins: readonly OriginMeta[]): IncomeOrigin[] {
  const later = new Set(origins.filter((meta) => meta.firstDay !== null && meta.firstDay > window.to).map((meta) => meta.origin));
  return INCOME_ORIGINS.filter((origin) => window.byOrigin[origin] === null && !later.has(origin));
}

/** The stack of a day, from the axis up, the reserve payment last. */
export const originStack = (byOrigin: ByOrigin) => INCOME_ORIGINS.map((origin) => ({ value: byOrigin[origin] ?? 0, ink: ORIGIN_INK[origin].ink, estimated: ORIGIN_INK[origin].estimated }));

const isGap = (row: IncomeBarDay, notRead: readonly IncomeOrigin[]) => row.missing.some((origin) => !notRead.includes(origin));

/** The income of each day, by origin. A day that lacks an origin the others have is hatched, never drawn short. */
export function IncomeBars({ days, notRead, label, height }: { days: readonly IncomeBarDay[]; notRead: readonly IncomeOrigin[]; label: string; height?: number }) {
  const slots: BarSlot[] = days.map((row) => ({ key: row.day, mark: days.length > 370 ? monthYearText(row.day) : dayText(row.day), stacks: [originStack(row.byOrigin)], gap: isGap(row, notRead) }));
  return (
    <BarChart
      slots={slots}
      label={label}
      axisText={formatUsdAxis}
      totalText={usdText}
      height={height}
      tip={(index) => {
        const row = days[index];
        const lacks = row.missing.map((origin) => ORIGIN_LABEL[origin]);
        const read = INCOME_ORIGINS.reduce((sum, origin) => sum + (row.byOrigin[origin] ?? 0), 0);
        return (
          <>
            <TipTitle>{dayYearText(row.day)}</TipTitle>
            {row.totalUsd !== null && lacks.length === 0 && <TipLine><TipFigure label="Total" value={usdText(row.totalUsd)} /></TipLine>}
            {lacks.length > 0 && read > 0 && <TipLine><TipFigure label="Origins read" value={usdText(read)} /></TipLine>}
            {(row.byOrigin.reserve ?? 0) > 0 && row.totalExcludingReserveUsd !== null && <TipLine><TipFigure label="Without the reserve payment" value={usdText(row.totalExcludingReserveUsd)} /></TipLine>}
            {INCOME_ORIGINS.filter((origin) => (row.byOrigin[origin] ?? 0) > 0).map((origin) => (
              <TipLine key={origin}><TipFigure label={ORIGIN_LABEL[origin]} value={usdText(row.byOrigin[origin])} /></TipLine>
            ))}
            {lacks.length > 0 && <TipLine>Not read: {lacks.join(", ")}</TipLine>}
          </>
        );
      }}
    />
  );
}

/** The colours of the origins drawn, what a hatch means, and what was not read. */
export function OriginLegend({ days, notRead }: { days: readonly IncomeBarDay[]; notRead: readonly IncomeOrigin[] }) {
  const drawn = INCOME_ORIGINS.filter((origin) => days.some((row) => (row.byOrigin[origin] ?? 0) > 0));
  return (
    <>
      {drawn.map((origin) => (
        <Key key={origin} ink={ORIGIN_INK[origin].ink} fill={ORIGIN_INK[origin].estimated ? "estimated" : "plain"}>{ORIGIN_LABEL[origin]}</Key>
      ))}
      {days.some((row) => isGap(row, notRead)) && <Key ink="dim" fill="gap">Day not read in full</Key>}
      {notRead.length > 0 && <Key>{`Never read, so not drawn: ${notRead.map((origin) => ORIGIN_LABEL[origin]).join(", ")}`}</Key>}
    </>
  );
}
