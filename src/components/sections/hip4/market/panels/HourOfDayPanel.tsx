"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { formatUtcClock, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { compactCount, formatCount } from "@/lib/formatters/numberFormatting";
import { pctText } from "../../../hip3/shared/labels";
import { hourText } from "../../activity/labels";
import { useSharedCandles } from "../candles-read";
import { candlesState } from "../candles-state";
import { PanelSubject } from "../cells";
import { dayHourFacts, hoursOfDay, MIN_TRADED_HOURS, sizeFacts, sizeHours, type DayHour } from "../charts-model";

const HOUR_MS = 3_600_000;

const amountText = (value: number): string => (value === 0 ? "0" : value < 10 ? value.toFixed(1) : compactCount(value));
const moment = (at: number): string => `${formatUtcDay(at)} ${formatUtcClock(at)}`;
const daysText = (count: number): string => `${formatCount(count)} ${count === 1 ? "day" : "days"}`;

function slotTip(slot: DayHour) {
  return (
    <>
      <TipTitle>{`${hourText(slot.hour)} to ${hourText((slot.hour + 1) % 24)} UTC`}</TipTitle>
      {slot.average === null ? (
        <TipLine>This hour of the day is not in the hours held</TipLine>
      ) : (
        <>
          <TipLine>
            <TipFigure label="Contracts a day" value={amountText(slot.average)} />
          </TipLine>
          <TipLine>
            <TipFigure label="Contracts" value={compactCount(slot.contracts)} />
            <TipFigure label="Trades" value={formatCount(slot.trades)} />
            <TipFigure label="Over" value={daysText(slot.days)} />
          </TipLine>
        </>
      )}
    </>
  );
}

export interface HourOfDayPanelProps {
  /** Whose trades they are: the outcome's name, or the first side's. */
  name: string;
  /** For the image: the market's number. */
  number: string;
  isolated: boolean;
}

/**
 * At what time of day this outcome trades: the contracts of each UTC hour, averaged over the days of the price history.
 * It draws the read of the price history, so it asks for nothing of its own. Only whole hours count, not the hour of the
 * read; an hour of the day the history never holds is a gap, not a 0.
 */
export function HourOfDayPanel({ name, number, isolated }: HourOfDayPanelProps) {
  const [boxRef, read] = useSharedCandles("day-hours");

  const block = read.data?.known === true ? read.data.answer.candles : null;
  const rows = block?.data?.rows ?? null;
  const readAt = block?.readAt ?? null;
  const from = rows?.[0]?.t ?? null;
  const to = readAt === null ? 0 : Math.floor(readAt / HOUR_MS) * HOUR_MS - HOUR_MS;
  const hours = rows && from !== null ? sizeHours(rows, from, to) : [];
  const traded = sizeFacts(hours).traded;
  const day = hoursOfDay(hours);
  const facts = dayHourFacts(day);
  const enough = traded >= MIN_TRADED_HOURS && facts !== null;
  const { status, emptyLabel } = candlesState(read, enough, "the last 14 days");
  const span = hours.length > 0 ? `${moment(hours[0].t)} to ${moment(to + HOUR_MS)} UTC` : "";

  return (
    // The box the read watches stands between the fold of a phone and its panel: it hides the second title, as the fold does.
    <div ref={boxRef} className="flex min-w-0 flex-col max-[760px]:[&>section>header]:justify-end max-[760px]:[&>section>header]:pt-0 max-[760px]:[&>section>header>h2]:sr-only max-[760px]:[&>section]:bg-transparent">
      <Panel
        id="hip4-market-day-hours"
        title="When in the day"
        suffix="contracts by UTC hour"
        className="flex-1"
        capture={{ filename: "hip4-market-hours-of-day", claim: enough ? `${number} · the busiest UTC hour of one outcome is ${hourText(facts.busiest.hour)}, over ${span}.` : undefined }}
        figures={
          enough && (
            <>
              <PanelSubject kind={isolated ? "Side" : "Outcome"} name={name} />
              <Figures>
                <Figure label="Busiest hour, UTC" value={hourText(facts.busiest.hour)} sub={`${amountText(facts.busiest.average)} contracts a day`} />
                <Figure label="Its share" size="sm" value={pctText(facts.share)} sub={`of ${compactCount(facts.contracts)} contracts`} />
                <Figure label="Hours held" size="sm" value={formatCount(hours.length)} sub={`${formatCount(traded)} with a trade`} />
              </Figures>
            </>
          )
        }
        legend={
          <Legend>
            <span>{`Contracts in the hour, mean of the days, ${isolated ? "the first side" : "the Yes side"}`}</span>
            {span && <span>{`Whole hours from ${span}`}</span>}
            {day.some((slot) => slot.days === 0) && <span>Hatched: an hour of the day not held yet</span>}
          </Legend>
        }
        source={block?.source.length ? block.source : ["hyperliquid"]}
        readAt={readAt}
        status={status}
        onRetry={read.refetch}
        emptyLabel={emptyLabel}
        skeleton="block"
        reserveHeight={260}
      >
        {enough && (
          <ChartFill height={200}>
            {(height) => (
              <Bars
                label={`Contracts by UTC hour of the day, ${span}`}
                from="start"
                minEvery={3}
                height={height}
                bars={day.map((slot) => ({ key: String(slot.hour), value: slot.average }))}
                axisText={amountText}
                slotText={(index) => hourText(day[index]?.hour ?? 0)}
                tip={(index) => (day[index] ? slotTip(day[index]) : null)}
              />
            )}
          </ChartFill>
        )}
      </Panel>
    </div>
  );
}
