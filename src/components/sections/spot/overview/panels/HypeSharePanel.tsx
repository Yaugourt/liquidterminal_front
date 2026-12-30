"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { LineChart } from "@/components/socle/charts/LineChart";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotOverview } from "@/services/spot";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dateText, pctText } from "../../../hip3/shared/labels";
import { FillHeight } from "../../shared/FillHeight";
import { blockNote } from "../../shared/reasons";
import { dayMarks, SHARE_MIN_DAYS, shareDays, shareFacts } from "../charts-model";
import type { SpotRead } from "../read";

const pick = (answer: SpotOverview) => answer.days;
const EXPECTED = ["hyperliquid"] as const;
/** The least height of the chart; it takes what the panel beside it leaves. */
const CHART_MIN = 220;
const CHART_IMAGE = 200;

const axisShare = (value: number) => `${Math.round(value * 100)}%`;

/** The share of each complete day's spot volume that is on the pair HYPE/USDC: is HYPE's part rising? */
export function HypeSharePanel({ read }: { read: SpotRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.days ?? null;
  const data = block?.data ?? null;
  const days = useMemo(() => shareDays(data?.points ?? []), [data]);
  const facts = shareFacts(days);
  const complete = data !== null && data.pairsRead === data.pairsTotal;
  const note = block ? blockNote(block) : null;
  const of = complete ? "of the spot volume" : "of the volume of the pairs read";
  const claim = facts.last ? `The pair HYPE/USDC made ${pctText(facts.last.share)} ${of} on ${formatUtcDay(facts.last.at)}, the last complete day.` : undefined;
  const say = (index: number) => {
    const day = days[index];
    if (!day) return "";
    return day.share === null ? `${formatUtcDay(day.at)}: not read` : `${formatUtcDay(day.at)}: ${pctText(day.share)} ${of}`;
  };

  return (
    <Panel
      id="spot-hype-share"
      title="HYPE/USDC share"
      suffix={data ? `${formatCount(days.length)} days` : "per UTC day"}
      capture={{ filename: "spot-hype-usdc-share", claim }}
      figures={
        data &&
        facts.last && (
          <Figures>
            <Figure label="Last full day" value={pctText(facts.last.share)} sub={`${formatUtcDay(facts.last.at)}, UTC`} />
            {facts.median !== null && <Figure label="Median day" size="sm" value={pctText(facts.median)} sub={`of ${formatCount(facts.read)} days`} />}
            {facts.highest && <Figure label="Highest day" size="sm" value={pctText(facts.highest.share)} sub={formatUtcDay(facts.highest.at)} />}
          </Figures>
        )
      }
      legend={
        data && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: `The pair HYPE/USDC alone, ${of} of each complete UTC day` },
              ...(complete ? [] : [{ label: `${formatCount(data.pairsRead)} of ${formatCount(data.pairsTotal)} pairs read, so the share can be too high` }]),
              ...(facts.missing > 0 ? [{ label: `${formatCount(facts.missing)} ${facts.missing === 1 ? "day" : "days"} not read: the line breaks` }] : []),
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      skeleton="block"
      reserveHeight={CHART_MIN}
      emptyLabel="No day held yet"
      {...state}
    >
      {data &&
        (facts.read < SHARE_MIN_DAYS ? (
          <p className="text-[13px] leading-5 text-text-secondary">{`Too few days to draw a course: ${formatCount(facts.read)} read.`}</p>
        ) : (
          <FillHeight min={CHART_MIN} image={CHART_IMAGE}>
            {(height) => (
              <LineChart
                label={`Share of the pair HYPE/USDC in the spot volume, per UTC day over ${formatCount(days.length)} days`}
                values={days.map((day) => day.share)}
                marks={dayMarks(days.length).map((index) => ({ index, label: formatUtcDay(days[index].at) }))}
                formatValue={axisShare}
                gutter={40}
                height={height}
                describe={say}
                tip={(index) => {
                  const day = days[index];
                  if (!day) return null;
                  return (
                    <>
                      <TipTitle>{`${dateText(day.at)}, UTC day`}</TipTitle>
                      {day.share === null || day.hype === null || day.total === null ? (
                        <TipLine>Not read</TipLine>
                      ) : (
                        <>
                          <TipLine>
                            <TipFigure label="Share" value={pctText(day.share)} />
                          </TipLine>
                          <TipLine>
                            <TipFigure label="HYPE/USDC" value={formatUsdFigure(day.hype)} />
                            <TipFigure label={complete ? "All pairs" : "Pairs read"} value={formatUsdFigure(day.total)} />
                          </TipLine>
                        </>
                      )}
                    </>
                  );
                }}
              />
            )}
          </FillHeight>
        ))}
    </Panel>
  );
}
