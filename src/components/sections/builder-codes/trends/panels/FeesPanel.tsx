"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { BuilderCodesDailyFees, BuilderCodesTrends, BuilderCodesTrendsRange } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dateText } from "../../../hip3/shared/labels";
import { builderLabel } from "../../shared/BuilderCell";
import { fullCountText, usdText } from "../../shared/labels";
import { BuilderDayBars } from "../charts/BuilderDayBars";
import { builderTone, OTHERS_TONE, RANGES, rangeWords, stackOf, sumOf } from "../model";
import { FILES_SOURCES, type TrendsRead } from "../read";

const pick = (answer: BuilderCodesTrends) => answer.fees;
const isEmpty = (data: BuilderCodesDailyFees) => data.days.length === 0;
/** Builders named one by one in a day's tip; the others of the day are summed on one line. */
const TIP_BUILDERS = 5;

/** A colour swatch of the legend: the tone of a stack part, with its opacity. */
export function Swatch({ className, opacity }: { className: string; opacity: number }) {
  return <i aria-hidden style={{ opacity }} className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] ${className}`} />;
}

/**
 * Builder fees by day: the 12 largest builders of the range, each its own part of the bar, largest at the bottom, and
 * the other builders summed in grey. A day not read is a hatched slot. Fees only: the volume of the files and of the
 * data source are not counted the same way, so no volume is drawn.
 */
export function FeesPanel({ read, range, onRange }: { read: TrendsRead; range: BuilderCodesTrendsRange; onRange: (range: BuilderCodesTrendsRange) => void }) {
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const data = read.data?.fees.data ?? null;

  const view = useMemo(() => {
    if (!data) return null;
    const parts = data.builders.map((entry, index) => ({ entry, tone: builderTone(index) }));
    const stacks = [...parts.map(({ entry, tone }) => stackOf(entry.address, tone, entry.fees)), stackOf("others", OTHERS_TONE, data.others.fees)];
    const { total, days } = sumOf(data.total);
    const values = data.total;
    let peak = -1;
    values.forEach((value, index) => {
      if (value !== null && (peak < 0 || value > (values[peak] as number))) peak = index;
    });
    return { parts, stacks, total, days, peak };
  }, [data]);

  const words = rangeWords(range);
  const claim = view && view.days > 0 ? `Builders earned ${usdText(view.total)} in fees over the ${view.days} days read of the last ${words}.` : undefined;

  return (
    <Panel
      id="builder-codes-fees-by-day"
      title="Builder fees by day"
      suffix={words}
      control={<PanelSegment label="Range" options={RANGES.map(({ value, label }) => ({ value, label }))} value={range} onChange={onRange} />}
      controlWraps
      capture={{ filename: "builder-codes-fees-by-day", claim }}
      figures={
        view &&
        data && (
          <Figures>
            <Figure label="Builder fees" value={view.days === 0 ? <NoData reason="No day of this range was read" /> : usdText(view.total)} sub="on the days read" />
            <Figure label="Per day read" size="sm" value={view.days === 0 ? <NoData reason="No day of this range was read" /> : usdText(view.total / view.days)} />
            <Figure
              label="Largest day"
              size="sm"
              value={view.peak < 0 ? <NoData reason="No day of this range was read" /> : usdText(data.total[view.peak] as number)}
              sub={view.peak < 0 ? undefined : dateText(data.days[view.peak])}
            />
          </Figures>
        )
      }
      legend={
        view && data ? (
          <>
            <span className="flex items-center gap-1.5 whitespace-nowrap text-text-tertiary">Largest at the bottom</span>
            {view.parts.map(({ entry, tone }) => (
              <span key={entry.address} className="flex items-center gap-1.5 whitespace-nowrap">
                <Swatch className={tone.swatch} opacity={tone.opacity} />
                <span className={entry.name.text ? undefined : "mono"}>{builderLabel(entry)}</span>
                {entry.name.withheld && <span className="text-text-tertiary">name withheld</span>}
              </span>
            ))}
            {data.others.count > 0 && (
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Swatch className={OTHERS_TONE.swatch} opacity={OTHERS_TONE.opacity} />
                {`Others, ${fullCountText(data.others.count)}`}
              </span>
            )}
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] border border-border-strong [background:repeating-linear-gradient(45deg,transparent_0_2px,rgb(var(--border-strong,128_128_128)/0.7)_2px_3px)]" />
              Day not read
            </span>
          </>
        ) : undefined
      }
      emptyLabel="No day was read in this range"
      skeleton="block"
      reserveHeight={300}
      {...state}
    >
      {data && view && (
        <BuilderDayBars
          days={data.days}
          stacks={view.stacks}
          label={`Builder fees by day over ${words}, by builder`}
          formatAxis={formatUsdAxis}
          formatTop={usdText}
          tip={(index) => {
            const value = data.total[index];
            if (value === null) {
              return (
                <>
                  <TipTitle>{dateText(data.days[index])}, UTC day</TipTitle>
                  <TipLine>Not read</TipLine>
                </>
              );
            }
            const byDay = view.parts.map(({ entry }) => ({ entry, fees: entry.fees[index] ?? 0 })).filter((item) => item.fees > 0).sort((a, b) => b.fees - a.fees);
            const named = byDay.slice(0, TIP_BUILDERS);
            const rest = value - named.reduce((sum, item) => sum + item.fees, 0);
            return (
              <>
                <TipTitle>{dateText(data.days[index])}, UTC day</TipTitle>
                <TipLine>
                  {named.map((item) => (
                    <TipFigure key={item.entry.address} label={builderLabel(item.entry)} value={usdText(item.fees)} />
                  ))}
                  {rest > 0.5 && <TipFigure label="Others" value={usdText(rest)} />}
                </TipLine>
                <TipLine>
                  <TipFigure label="Total" value={usdText(value)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
