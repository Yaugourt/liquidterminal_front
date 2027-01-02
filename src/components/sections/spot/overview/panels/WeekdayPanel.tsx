"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotOverview } from "@/services/spot";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dateText } from "../../../hip3/shared/labels";
import { WEEKDAYS } from "../../../traders/activity/model";
import { FillHeight } from "../../shared/FillHeight";
import { blockNote } from "../../shared/reasons";
import { WEEKDAY_MIN_DAYS, weekdayVolumes, type WeekdayFacts } from "../charts-model";
import type { SpotRead } from "../read";

const pick = (answer: SpotOverview) => answer.days;
const EXPECTED = ["hyperliquid"] as const;
/** The scale of the drawing (20 px above the lanes, 24 under) and the least and most a lane takes. */
const FRAME = 44;
const LANE_MIN = 30;
const LANE_MAX = 64;
const CHART_MIN = FRAME + 7 * LANE_MIN;
const CHART_IMAGE = FRAME + 7 * LANE_MIN;

function Dots({ facts, height, complete }: { facts: WeekdayFacts; height: number; complete: boolean }) {
  const phone = useIsPhone();
  const lanes = useMemo(
    () =>
      facts.lanes.map((lane): DotLane => ({
        id: String(lane.weekday),
        label: phone ? WEEKDAYS[lane.weekday].slice(0, 3) : WEEKDAYS[lane.weekday],
        sub: `${formatCount(lane.days.length)} ${lane.days.length === 1 ? "day" : "days"}`,
        points: lane.days.map((day) => ({ id: String(day.at), value: day.volume, tone: day.recent ? "accent" : "quiet" })),
        mark: lane.median,
        value: formatUsdFigure(lane.median),
      })),
    [facts, phone]
  );
  const words = complete ? "spot volume" : "volume of the pairs read";
  return (
    <DotRows
      lanes={lanes}
      domain={[0, facts.highest * 1.04 || 1]}
      formatTick={formatUsdAxis}
      labelWidth={phone ? 80 : 124}
      valueWidth={56}
      valueHead="Median"
      laneHeight={Math.min(LANE_MAX, Math.max(LANE_MIN, Math.floor((height - FRAME) / 7)))}
      label={`The ${words} of each complete UTC day, by weekday`}
      describe={(lane, point) => `${WEEKDAYS[Number(lane.id)]} ${formatUtcDay(Number(point.id))}: ${formatUsdFigure(point.value)}, median of the weekday ${lane.value}`}
      tip={(lane, point) => (
        <>
          <TipTitle>{`${WEEKDAYS[Number(lane.id)]} ${dateText(Number(point.id))}, UTC day`}</TipTitle>
          <TipLine>
            <TipFigure label={complete ? "Volume" : "Volume, pairs read"} value={formatUsdFigure(point.value)} />
          </TipLine>
          <TipLine>
            <TipFigure label={`${WEEKDAYS[Number(lane.id)]} median`} value={lane.value} />
          </TipLine>
        </>
      )}
    />
  );
}

/** One dot per complete UTC day, a lane per weekday, a tick at the median: is the weekend quiet by habit? */
export function WeekdayPanel({ read }: { read: SpotRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.days ?? null;
  const data = block?.data ?? null;
  const facts = useMemo(() => (data ? weekdayVolumes(data) : null), [data]);
  const complete = data !== null && data.pairsRead === data.pairsTotal;
  const note = block ? blockNote(block) : null;
  const enough = facts !== null && facts.days >= WEEKDAY_MIN_DAYS;
  const claim =
    facts && enough && facts.weekend !== null && facts.week !== null
      ? `Over ${formatCount(facts.days)} complete days${complete ? "" : `, on the ${formatCount(data?.pairsRead ?? 0)} of ${formatCount(data?.pairsTotal ?? 0)} pairs read`}, the median weekend day traded ${formatUsdFigure(facts.weekend)} on spot and the median day from Monday to Friday ${formatUsdFigure(facts.week)}.`
      : undefined;

  return (
    <Panel
      id="spot-weekday-volume"
      title="Volume by weekday"
      suffix={facts ? `${formatCount(facts.days)} days` : "per UTC day"}
      capture={{ filename: "spot-volume-by-weekday", claim }}
      figures={
        enough &&
        facts &&
        facts.weekend !== null &&
        facts.week !== null && (
          <Figures>
            <Figure label="Weekend day" value={formatUsdFigure(facts.weekend)} sub="median, Sat and Sun" />
            <Figure label="Monday to Friday" size="sm" value={formatUsdFigure(facts.week)} sub="median day" />
          </Figures>
        )
      }
      legend={
        data && (
          <Legend className="!whitespace-normal">
            <DotKey tone="quiet">A complete UTC day</DotKey>
            <DotKey tone="accent">One of the last 7</DotKey>
            <TickKey>Median of the weekday</TickKey>
            {!complete && <span>{`${formatCount(data.pairsRead)} of ${formatCount(data.pairsTotal)} pairs read, so each day is a floor`}</span>}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={CHART_MIN}
      emptyLabel="No day held yet"
      {...state}
    >
      {facts &&
        (enough ? (
          <FillHeight min={CHART_MIN} image={CHART_IMAGE}>
            {(height) => <Dots facts={facts} height={height} complete={complete} />}
          </FillHeight>
        ) : (
          <p className="text-[13px] leading-5 text-text-secondary">{`Too few days to compare the weekdays: ${formatCount(facts.days)} read.`}</p>
        ))}
    </Panel>
  );
}
