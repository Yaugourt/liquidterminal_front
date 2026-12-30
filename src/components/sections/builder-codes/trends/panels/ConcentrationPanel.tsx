"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { BuilderCodesDailyConcentration, BuilderCodesTrends, BuilderCodesTrendsRange } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dateText, pctText } from "../../../hip3/shared/labels";
import { DayLines, type DayLine } from "../charts/DayLines";
import { lastIndexWith, rangeWords } from "../model";
import { FILES_SOURCES, type TrendsRead } from "../read";
import { Swatch } from "./FeesPanel";

const pick = (answer: BuilderCodesTrends) => answer.concentration;
const isEmpty = (data: BuilderCodesDailyConcentration) => data.days.length === 0;

const TIERS = [
  { key: "top1", label: "Largest 1", stroke: "stroke-series-1", dot: "fill-series-1", swatch: "bg-series-1" },
  { key: "top5", label: "Largest 5", stroke: "stroke-series-3", dot: "fill-series-3", swatch: "bg-series-3" },
  { key: "top10", label: "Largest 10", stroke: "stroke-series-4", dot: "fill-series-4", swatch: "bg-series-4" },
] as const;

/**
 * How much of each day's builder fees the day's largest 1, 5 and 10 builders hold, out of every tracked builder (an
 * exact share: the sums come from the whole table, not from the builders drawn in the fees panel). The largest of one
 * day need not be the largest of the next. A day not read breaks the lines.
 */
export function ConcentrationPanel({ read, range }: { read: TrendsRead; range: BuilderCodesTrendsRange }) {
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const data = read.data?.concentration.data ?? null;
  const last = data ? lastIndexWith(data.top1) : -1;
  const words = rangeWords(range);
  const lines: DayLine[] = data ? TIERS.map((tier) => ({ key: tier.key, stroke: tier.stroke, dot: tier.dot, values: data[tier.key] })) : [];
  const claim = data && last >= 0 ? `The 10 largest builders held ${pctText(data.top10[last])} of builder fees on ${dateText(data.days[last])}, the largest one ${pctText(data.top1[last])}.` : undefined;
  return (
    <Panel
      id="builder-codes-concentration-daily"
      title="Concentration"
      suffix="of tracked builders, by day"
      capture={{ filename: "builder-codes-concentration-by-day", claim }}
      figures={
        data && (
          <Figures>
            {TIERS.map((tier, index) => (
              <Figure
                key={tier.key}
                label={tier.label}
                size={index === 0 ? "lg" : "sm"}
                value={last < 0 ? <NoData reason="No day of this range was read" /> : pctText(data[tier.key][last] as number)}
                sub={last < 0 ? undefined : index === 0 ? `of the fees, ${dateText(data.days[last])}` : "of the fees"}
              />
            ))}
          </Figures>
        )
      }
      legend={
        <>
          {TIERS.map((tier) => (
            <span key={tier.key} className="flex items-center gap-1.5 whitespace-nowrap">
              <Swatch className={tier.swatch} opacity={1} />
              {tier.label}
            </span>
          ))}
          <Legend items={[{ label: "Share of the day's builder fees, over all tracked builders" }, { label: "The largest builders can change from one day to the next" }]} />
        </>
      }
      emptyLabel="No day was read in this range"
      skeleton="block"
      reserveHeight={300}
      {...state}
    >
      {data && (
        <ChartFill height={220}>
          {(height) => (
            <DayLines
              days={data.days}
              lines={lines}
              height={height}
              label={`Share of the day's builder fees held by the largest 1, 5 and 10 builders, over ${words}`}
              tip={(index) => (
                <>
                  <TipTitle>{dateText(data.days[index])}, UTC day</TipTitle>
                  {data.top1[index] === null ? (
                    <TipLine>Not read</TipLine>
                  ) : (
                    <TipLine>
                      {TIERS.map((tier) => (
                        <TipFigure key={tier.key} label={tier.label} value={pctText(data[tier.key][index] as number)} />
                      ))}
                    </TipLine>
                  )}
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
