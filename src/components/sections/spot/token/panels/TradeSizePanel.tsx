"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { LineChart } from "@/components/socle/charts/LineChart";
import { formatReadTime, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotTokenPair } from "@/services/spot";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { FillHeight } from "../../shared/FillHeight";
import { priceText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { candlePanelState, type SpotCandlesState } from "../candle-state";
import { HOUR_MS, hourSlots, TRADE_SIZE_MIN_HOURS, tradeSizes, type HourSlot, type TradeSizeFacts } from "../charts-model";
import { unitsAxis, unitsText } from "../hour-words";

const HEIGHT = 220;
const CHART_IMAGE = 190;
const DAY_MS = 24 * HOUR_MS;

const tradesText = (count: number) => `${formatCount(count)} ${count === 1 ? "trade" : "trades"}`;

/** A mark at the midnights of every few days, so that about four stand on a phone and seven on a wide panel. */
function dayMarks(slots: readonly HourSlot[], most: number): Array<{ index: number; label: string }> {
  const every = Math.max(1, Math.ceil(slots.length / 24 / most));
  return slots.flatMap((slot, index) => (slot.t % DAY_MS === 0 && Math.floor(slot.t / DAY_MS) % every === 0 ? [{ index, label: formatUtcDay(slot.t) }] : []));
}

function figures(facts: TradeSizeFacts, unit: string) {
  return (
    facts.overall !== null && (
      <Figures>
        <Figure label="Average trade" value={unitsText(facts.overall)} sub={`${unit}, all hours`} />
        {facts.lastDay !== null && <Figure label="Last 24h" size="sm" value={unitsText(facts.lastDay)} sub={unit} />}
      </Figures>
    )
  );
}

/** Volume over number of trades, hour by hour: are the trades getting larger or smaller? */
export function TradeSizePanel({ pair, read }: { pair: SpotTokenPair; read: SpotCandlesState }) {
  const phone = useIsPhone();
  const answer = read.answer;
  const block = answer?.candles ?? null;
  const rows = block?.data?.rows;
  const readAt = block?.readAt ?? null;
  const windowMs = answer?.windowMs ?? null;
  const fresh = block?.status === "ok";
  const slots = useMemo(() => (rows && windowMs !== null && readAt !== null ? hourSlots(rows, windowMs, readAt, fresh) : null), [rows, windowMs, readAt, fresh]);
  const facts = useMemo(() => (slots ? tradeSizes(slots) : null), [slots]);
  const unit = pair.base.name;
  const note = block ? blockNote(block) : null;
  const enough = facts !== null && facts.traded >= TRADE_SIZE_MIN_HOURS;
  const days = slots ? Math.round(slots.length / 24) : null;
  const claim = facts && enough && facts.overall !== null ? `The average trade on ${pair.name} was ${unitsText(facts.overall)} ${unit} over the hours read.` : undefined;

  const hourText = (index: number) => {
    const slot = slots?.[index];
    if (!slot) return "";
    const when = formatReadTime(slot.t, "stamp");
    return slot.candle ? `${when}: ${unitsText(slot.candle.v / slot.candle.n)} ${unit} a trade, ${tradesText(slot.candle.n)}` : `${when}: no trade`;
  };

  return (
    <Panel
      id="spot-token-trade-size"
      title="Average trade size"
      suffix={days !== null && days >= 2 ? `by hour, ${formatCount(days)} days` : "by hour"}
      controlWraps
      capture={{ filename: "spot-token-trade-size", claim }}
      figures={facts && enough ? figures(facts, unit) : undefined}
      legend={
        facts &&
        enough && (
          <Legend className="!whitespace-normal">
            <span>{`Volume over number of trades, in ${unit}, from hourly candles`}</span>
            {facts.empty > 0 && <span>{`A gap: an hour with no trade, ${formatCount(facts.empty)} of them`}</span>}
            <span>The hour running is left out</span>
            {facts.largest && <span>{`Largest: ${unitsText(facts.largest.size)} over ${tradesText(facts.largest.trades)}, ${formatReadTime(facts.largest.t, "stamp")}`}</span>}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      emptyLabel="No trade in the hours read"
      onRetry={read.refetch}
      {...candlePanelState(read)}
    >
      {facts &&
        slots &&
        (enough ? (
          <FillHeight min={HEIGHT} image={CHART_IMAGE}>
            {(height) => (
              <LineChart
                label={`Average trade size of ${pair.name} by hour, in ${unit}`}
                values={facts.values}
                marks={dayMarks(slots, phone ? 4 : 7)}
                formatValue={unitsAxis}
                gutter={40}
                height={height}
                tip={(index) => {
                  const slot = slots[index];
                  if (!slot) return null;
                  return (
                    <>
                      <TipTitle>{formatReadTime(slot.t, "stamp")}</TipTitle>
                      {slot.candle ? (
                        <>
                          <TipLine>
                            <TipFigure label="Average" value={`${unitsText(slot.candle.v / slot.candle.n)} ${unit}`} />
                            <TipFigure label="Trades" value={formatCount(slot.candle.n)} />
                          </TipLine>
                          <TipLine>
                            <TipFigure label="At the close, about" value={`${priceText((slot.candle.v / slot.candle.n) * slot.candle.c)} ${pair.quote.name}`} />
                          </TipLine>
                        </>
                      ) : (
                        <TipLine>No trade in this hour</TipLine>
                      )}
                    </>
                  );
                }}
                describe={hourText}
              />
            )}
          </FillHeight>
        ) : (
          <div className="flex flex-1 items-center">
            <p className="text-[13px] leading-5 text-text-secondary">{`Too few hours with a trade to draw: ${formatCount(facts.traded)} of ${formatCount(facts.values.length)}. It takes ${TRADE_SIZE_MIN_HOURS}.`}</p>
          </div>
        ))}
    </Panel>
  );
}
