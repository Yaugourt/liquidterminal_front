"use client";

import { useMemo } from "react";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useStablePegHours } from "@/services/stable";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { useReadState } from "../../perpetuals/shared/read";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { Fig, Figs, ReadNotes } from "../shared/bits";
import { countText, dayText, plural, pointText, shareText, sizeText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import { panelOf } from "../shared/panel";
import { hoursScale, hourText, LOW_USD, tradingHours } from "./hours";

export const HOURS_TITLE = "When does USDT0 trade most?";
/** An hour with nothing traded has no place on a scale of powers of ten: it is held at the low edge, like the amounts under it. */
const onScale = (usd: number) => (usd > 0 ? Math.log10(usd) : 0);

/**
 * The dollars USDT0 traded against USDC in each hour of the last 90 days, a lane per hour of the UTC day, one dot a day,
 * with the median. The dots are there because the days differ a lot: a median alone would read as a promise. It has its own
 * read (the 90 day history), so a phone asks for it only when the panel is opened.
 */
export function HoursPanel() {
  const phone = useIsPhone();
  const read = useReadState(useStablePegHours());
  const { block, state } = panelOf(read, read.data?.deviation);
  const view = useMemo(() => tradingHours(block?.data?.rows.find((row) => row.symbol === "USDT0")), [block]);
  const scale = useMemo(() => (view ? hoursScale(view) : null), [view]);
  const lanes = useMemo(
    () =>
      (view?.hours ?? []).map(
        (one): DotLane => ({
          id: String(one.hour),
          label: hourText(one.hour),
          points: one.slots.map((slot) => ({ id: String(slot.at), value: onScale(slot.usd), tone: "accent", radius: phone ? 2 : 3 })),
          mark: onScale(one.medianUsd),
          value: usdText(one.medianUsd),
        })
      ),
    [view, phone]
  );
  const readAt = block?.readAt ?? null;
  const slotOf = (lane: DotLane, id: string) => view?.hours[Number(lane.id)].slots.find((slot) => String(slot.at) === id);
  const claim = view ? `USDT0 trades most at ${hourText(view.busiest.hour)} UTC: a median of ${usdText(view.busiest.medianUsd)} in that hour, against ${usdText(view.quietest.medianUsd)} at ${hourText(view.quietest.hour)}.` : undefined;
  const edges = view && scale ? [...(scale.under > 0 ? [`${countText(scale.under)} under ${sizeText(LOW_USD)}`] : []), ...(view.withoutTrade > 0 ? [`${countText(view.withoutTrade)} without a trade`] : []), ...(scale.over > 0 ? [`${countText(scale.over)} above ${sizeText(scale.highUsd)}`] : [])] : [];
  return (
    <Panel
      id="peg-hours"
      title={HOURS_TITLE}
      suffix={view ? `Against USDC, ${dayText(view.from)} to ${dayText(view.to)}` : "By UTC hour, 90 days"}
      {...state}
      status={block?.data && !view ? "empty" : state.status}
      emptyLabel="No hourly history of 90 days read"
      capture={{ filename: "stablecoins-usdt0-hours", claim }}
      reserveHeight={600}
      figures={
        view && (
          <Figs>
            <Fig lead label="Busiest hour" value={`${hourText(view.busiest.hour)} UTC`} sub={`median ${usdText(view.busiest.medianUsd)}`} />
            <Fig label="Quietest hour" value={`${hourText(view.quietest.hour)} UTC`} sub={`median ${usdText(view.quietest.medianUsd)}`} />
            <Fig label="Of the volume, busiest hour" value={shareText(view.usd > 0 ? view.busiest.usd / view.usd : null)} sub={`${shareText(1 / 24)} if every hour were equal`} />
          </Figs>
        )
      }
      legend={
        view &&
        scale && (
          <>
            <DotKey tone="accent">Dollars traded in that hour, one dot a day</DotKey>
            <TickKey>Median of the days</TickKey>
            <Key>Hours with no trade count as $0 in the median</Key>
            {edges.length > 0 && <DotKey tone="accent" open>{`Held at the edge: ${edges.join(", ")}`}</DotKey>}
            <Key>Each step of the scale is ten times the one before</Key>
            <Key>Volume is not depth: a busy hour does not say what an order costs</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {view && scale && (
        <DotRows
          lanes={lanes}
          domain={scale.domain}
          formatTick={(value) => (Number.isInteger(value) ? sizeText(10 ** value) : "")}
          labelWidth={phone ? 40 : 52}
          valueWidth={phone ? 58 : 72}
          valueHead="Median"
          laneHeight={22}
          label={`Dollars of USDT0 traded in each hour of the UTC day over ${plural(Math.round(view.slots / 24), "day")}. ${claim ?? ""}`}
          describe={(lane, point) => {
            const slot = slotOf(lane, point.id);
            return slot ? `${pointText(slot.at, readAt)}: ${slot.trades === 0 ? "no trade" : `${usdText(slot.usd)} in ${plural(slot.trades, "trade")}`}` : "";
          }}
          tip={(lane, point) => {
            const slot = slotOf(lane, point.id);
            const hour = view.hours[Number(lane.id)];
            if (!slot) return null;
            return (
              <>
                <TipTitle>{pointText(slot.at, readAt)}</TipTitle>
                <TipLine>
                  <TipFigure label="Traded" value={usdText(slot.usd)} />
                  <TipFigure label="Trades" value={countText(slot.trades)} />
                </TipLine>
                <TipLine>
                  <TipFigure label={`Median at ${lane.label}`} value={usdText(hour.medianUsd)} />
                  <TipFigure label="Half of the days" value={`${usdText(hour.lowUsd)} to ${usdText(hour.highUsd)}`} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
