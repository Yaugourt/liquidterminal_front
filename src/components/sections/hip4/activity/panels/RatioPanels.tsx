"use client";

import { useMemo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { LineChart } from "@/components/socle/charts/LineChart";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdExact, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip4ActivityDays, Hip4ActivityHistory } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { buyPerFill, feesPerTenThousand, MIN_POINTS, monthMarks, stepSlots, type RatioDay, type RatioSeries } from "../charts-model";
import { dayWithYear } from "../labels";
import type { Hip4HistoryRead } from "../read";

const pick = (answer: Hip4ActivityHistory) => answer.days;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: Hip4ActivityDays) => data.points.length === 0;

/** A small ratio keeps the decimals that tell it from 0. */
const ratioText = (value: number) => formatUsdExact(value, value > 0 && value < 0.1 ? 3 : 2);
const axisText = (value: number) => formatUsdExact(value, Number.isInteger(value) ? 0 : 1);

interface RatioPanelProps {
  read: Hip4HistoryRead;
  id: string;
  title: string;
  /** What one value is, the first words of the legend. */
  unit: string;
  series: (data: Hip4ActivityDays) => RatioSeries;
  /** The steps of the series are drawn over the line. */
  withSteps?: boolean;
  /** The two sums of a day the value is made of, for the tip. */
  parts: (day: RatioDay) => ReadonlyArray<{ label: string; value: string }>;
}

/** One ratio of two daily sums over the whole series. A day with no reading, or with nothing to divide by, is a gap. */
function RatioPanel({ read, id, title, unit, series, withSteps = false, parts }: RatioPanelProps) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.days.data ?? null;
  const drawn = useMemo(() => (data ? series(data) : null), [data, series]);
  const days = drawn?.days ?? [];
  const enough = drawn !== null && drawn.drawn >= MIN_POINTS;
  const covered = state.status === "loading" || state.status === "error";
  const status = covered || drawn === null || enough ? state.status : "empty";
  const steps = withSteps && data ? stepSlots(data.steps, days) : [];
  const last = [...days].reverse().find((day) => day.value !== null) ?? null;
  const marks = monthMarks(days).map((mark) => {
    const month = formatUtcDay(mark.at).split(" ")[1];
    return { index: mark.index, label: mark.year ? `${month} ${new Date(mark.at).getUTCFullYear()}` : month };
  });
  const valueOf = (day: RatioDay) => (day.value === null ? (day.point ? "nothing to divide by" : "no reading") : ratioText(day.value));

  return (
    <Panel
      id={id}
      title={title}
      suffix={days.length > 0 ? `per UTC day, ${formatCount(days.length)} days` : "per UTC day"}
      capture={{ filename: id, claim: enough && last?.value != null ? `${title} on HIP-4: ${ratioText(last.value)} on ${formatUtcDay(last.at)}.` : undefined }}
      legend={
        <Legend
          items={[
            { label: unit },
            ...(steps.length > 0 ? [{ label: "Dashed line: a day the fills step up, cause not read" }] : []),
            ...(drawn && drawn.missing > 0 ? [{ label: `${formatCount(drawn.missing)} ${drawn.missing === 1 ? "day" : "days"} with no reading: a gap in the line` }] : []),
            ...(drawn && drawn.undivided > 0 ? [{ label: `${formatCount(drawn.undivided)} ${drawn.undivided === 1 ? "day" : "days"} with nothing to divide by: a gap` }] : []),
            { label: "Complete UTC days only" },
          ]}
        />
      }
      emptyLabel={drawn && drawn.drawn > 0 ? `Fewer than ${MIN_POINTS} days to draw` : "No complete day yet"}
      skeleton="block"
      reserveHeight={220}
      {...state}
      status={status}
    >
      {enough && (
        <ChartFill height={220}>
          {(height) => (
            <LineChart
              height={height}
              label={`${title}, per UTC day over ${formatCount(days.length)} days`}
              values={days.map((day) => day.value)}
              marks={marks}
              formatValue={axisText}
              gutter={44}
              events={steps.map((step) => ({ index: step.index, label: formatUtcDay(step.at) }))}
              describe={(index) => `${dayWithYear(days[index].at)}: ${valueOf(days[index])}`}
              tip={(index) => {
                const day = days[index];
                return (
                  <>
                    <TipTitle>{`${dayWithYear(day.at)}, UTC day`}</TipTitle>
                    <TipLine>
                      <TipFigure label={title} value={valueOf(day)} />
                    </TipLine>
                    {day.point && (
                      <TipLine>
                        {parts(day).map((part) => (
                          <TipFigure key={part.label} label={part.label} value={part.value} />
                        ))}
                      </TipLine>
                    )}
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}

const perFill = (data: Hip4ActivityDays) => buyPerFill(data.points);
const perTenThousand = (data: Hip4ActivityDays) => feesPerTenThousand(data.points);
const perFillParts = ({ point }: RatioDay) => (point ? [{ label: "Buy notional", value: formatUsdFigure(point.buyNotionalUsdc) }, { label: "Fills", value: formatCount(point.fills) }] : []);
const feeParts = ({ point }: RatioDay) => (point ? [{ label: "Fees", value: formatUsdFigure(point.feesUsdc) }, { label: "Buy notional", value: formatUsdFigure(point.buyNotionalUsdc) }] : []);

/** Did the fills get smaller while they rose? The USDC bought over the fills of each day. */
export function BuyPerFillPanel({ read }: { read: Hip4HistoryRead }) {
  return <RatioPanel read={read} id="hip4-activity-buy-per-fill" title="Buy notional per fill" unit="USDC bought over all fills, buys and sells: not the size of a fill" series={perFill} withSteps parts={perFillParts} />;
}

/** Did what is paid for trading change? The fees of each day for 10,000 USDC bought. */
export function FeesPerBoughtPanel({ read }: { read: Hip4HistoryRead }) {
  return <RatioPanel read={read} id="hip4-activity-fees-per-bought" title="Fees per $10,000 bought" unit="Fees of both sides over the USDC of buys alone: a ratio, not a fee rate" series={perTenThousand} parts={feeParts} />;
}
