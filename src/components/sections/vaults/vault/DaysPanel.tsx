"use client";

import { DayBars } from "@/components/socle/charts/DayBars";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { ValueHistory } from "@/services/vaults";
import { Fig, Figs, ReadNotes } from "../shared/bits";
import { dayGains, dayHoursText, daySlots } from "../shared/days";
import { countText, dayText, signedUsdText } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";

const HEIGHT = 240;
const DAYS = 31;
/** Over a quarter of the days without a result, the bars would show the holes of the source, not the vault. */
const MOST_EMPTY = 0.25;
/** The days taken out to see what the rest made. */
const LUCKY = 3;

/** Steady, or a few lucky days: the gain of each UTC day over 30 days, and what is left without the best three. */
export function DaysPanel({ block, state }: PanelOf<ValueHistory>) {
  const data = block?.data ?? null;
  const days = data ? dayGains(data.series.month) : [];
  const slots = daySlots(days, DAYS);
  const still = days.every((day) => Math.abs(day.usd) < 1);
  const drawn = days.length > 0 && !still && slots.filter((slot) => slot.value === null).length <= slots.length * MOST_EMPTY;
  const total = days.reduce((sum, day) => sum + day.usd, 0);
  const best = [...days].sort((a, b) => b.usd - a.usd).slice(0, LUCKY);
  const worst = days.reduce((low, day) => (day.usd < low.usd ? day : low), days[0]);
  return (
    <Panel
      id="vault-days"
      title="Steady, or a few lucky days?"
      suffix="gain by day, 30 days"
      {...state}
      status={data && !drawn ? "empty" : state.status}
      emptyLabel={days.length > 0 && still ? "The gain did not move over 30 days" : "Too few points to tell the days apart"}
      skeleton="block"
      reserveHeight={HEIGHT}
      figures={
        drawn && (
          <Figs>
            <Fig lead label="Days that gained" value={`${countText(days.filter((day) => day.usd > 0).length)} of ${countText(days.length)}`} />
            <Fig label="Gain of these days" value={signedUsdText(total)} />
            <Fig label={`Without the ${LUCKY} best`} value={signedUsdText(total - best.reduce((sum, day) => sum + day.usd, 0))} sub={`best day ${dayText(Date.parse(best[0].day))}, ${signedUsdText(best[0].usd)}`} />
            <Fig label="Worst day" value={signedUsdText(worst.usd)} sub={dayText(Date.parse(worst.day))} />
          </Figs>
        )
      }
      legend={
        drawn && (
          <>
            <Key>Gain in dollars, deposits left out. The last day is not over</Key>
            <Key>{dayHoursText(days)}</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {drawn && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <DayBars
              signed
              slots={slots}
              height={height}
              label={`Gain of the vault by day, ${countText(days.length)} days`}
              tip={(slot) => (
                <>
                  <TipTitle>{`${dayText(Date.parse(slot.day))}${slot.partial ? ", not over" : ""}`}</TipTitle>
                  <TipLine>{slot.value === null ? "No reading that day" : <TipFigure label="Gain" value={signedUsdText(slot.value)} />}</TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
