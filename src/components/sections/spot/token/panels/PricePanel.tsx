"use client";

import { useState } from "react";
import { AlertBell } from "@/components/socle/AlertBell";
import { spotNameText } from "@/components/socle/alerts/spot-names";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { blockToPanelState, type PanelState } from "@/components/socle/panel-state";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { formatReadTime, formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { SPOT_TOKEN_CODE, useSpotCandles, type SpotCandleInterval, type SpotTokenPair } from "@/services/spot";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../../perpetuals/shared/checkup/StatusLine";
import { moveClass, moveText, priceText, amountText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { CandleChart, CHART_MIN_HEIGHT } from "../CandleChart";
import { candleFacts, isUsdcPair, startsLate } from "../model";
import { useOnScreen } from "../useOnScreen";

const OPTIONS: ReadonlyArray<{ value: SpotCandleInterval; label: string }> = [
  { value: "1h", label: "1h · 14 days" },
  { value: "1d", label: "1d · 90 days" },
];
const EXPECTED = ["hyperliquid"] as const;
const DAY_MS = 86_400_000;

/**
 * The candles of the pair shown, over 14 days of hours or 90 of days. They are asked for while the panel is on screen;
 * the backend's first read of a pair is waited for. Candles from HypeDexer carry its name in the foot.
 */
export function PricePanel({ index, pair }: { index: number; pair: SpotTokenPair }) {
  const [interval, setIntervalChosen] = useState<SpotCandleInterval>("1h");
  const [boxRef, onScreen] = useOnScreen<HTMLDivElement>();
  const phone = useIsPhone();
  const read = useSpotCandles(index, pair.coin, interval, onScreen);
  const block = read.answer?.candles ?? null;
  const rows = block?.data?.rows ?? [];
  const facts = candleFacts(rows);
  const days = read.answer ? Math.round(read.answer.windowMs / DAY_MS) : null;
  const window = days === null ? null : `${formatCount(days)} days`;
  // A pair younger than the window, or without a trade at its start, is dated from its first trade.
  const late = facts !== null && read.answer !== null && block?.readAt != null && startsLate(facts.firstAt, read.answer.windowMs, block.readAt);
  const since = late ? `since ${formatUtcDay(facts.firstAt)}` : null;
  const unit = pair.base.name;

  let state: PanelState;
  if (read.gone) state = { status: "empty", readAt: null, source: EXPECTED, reasons: [] };
  else if (!block) state = { status: read.error ? "error" : "loading", readAt: null, source: EXPECTED, reasons: [] };
  else if (block.data === null && read.notRead) state = { status: "loading", readAt: null, source: EXPECTED, reasons: block.reasons };
  else {
    state = blockToPanelState(block, { isEmpty: (data) => !data.rows.some((candle) => candle.n > 0) });
    if (state.status === "ready" && read.isStale) state = { ...state, status: "stale" };
  }
  if (state.source.length === 0) state = { ...state, source: EXPECTED };

  if (block?.reasons.includes(SPOT_TOKEN_CODE.candlesOff)) {
    return (
      <StatusLine title="The candles are switched off">No price chart of this pair is read.</StatusLine>
    );
  }

  const when = (at: number) => (interval === "1h" ? formatReadTime(at, "stamp") : formatUtcDay(at));
  const claim = facts && facts.change !== null && window ? `${pair.name} ${facts.change >= 0 ? "rose" : "fell"} ${moveText(Math.abs(facts.change))} ${since ?? `over ${window}`}.` : undefined;
  const note = block ? blockNote(block) : null;

  return (
    <div ref={boxRef} className="flex min-w-0 flex-col">
      <Panel
        id="spot-token-price"
        title="Price"
        // A phone has room for the switch only: the pair is named by the strip above.
        suffix={phone ? undefined : `${pair.name}, ${interval === "1h" ? "1 hour" : "1 day"} candles`}
        control={<PanelSegment label="Candle interval" options={OPTIONS} value={interval} onChange={setIntervalChosen} />}
        // A spot alert watches the USDC pair: no bell while another pair is shown.
        bell={
          isUsdcPair(pair) ? (
            <AlertBell preset={{ type: "spot_price_cross", params: { coin: unit }, label: `Alert on the spot price of ${spotNameText(unit)}`, reference: pair.price === null ? undefined : { label: `${pair.name} price`, value: priceText(pair.price) } }} />
          ) : undefined
        }
        capture={{ filename: "spot-token-price", claim }}
        figures={
          facts && (
            <Figures>
              <Figure
                label={since ? `Change ${since}` : window ? `Change, ${window}` : "Change"}
                value={facts.change === null ? "–" : <span className={moveClass(facts.change)}>{moveText(facts.change)}</span>}
                sub="first open to last close"
              />
              {facts.high.h > facts.low.l && <Figure label="High" size="sm" value={priceText(facts.high.h)} sub={when(facts.high.t)} />}
              {facts.high.h > facts.low.l && <Figure label="Low" size="sm" value={priceText(facts.low.l)} sub={when(facts.low.t)} />}
              <Figure label="Volume" size="sm" value={amountText(facts.volume)} sub={`${unit} traded`} />
            </Figures>
          )
        }
        legend={
          <Legend
            items={[
              { label: "Close at or above the open", tone: "up" },
              { label: "Close below the open", tone: "down" },
              { label: `Grey bars: volume in ${unit}` },
              { label: "Dashed: last close" },
              ...(note ? [{ label: note }] : []),
            ]}
            className="!whitespace-normal"
          />
        }
        emptyLabel={read.gone ? "This pair is no longer listed" : window ? `No trade in ${window}` : "No trade in the window"}
        skeleton="block"
        reserveHeight={CHART_MIN_HEIGHT}
        onRetry={read.refetch}
        {...state}
      >
        {read.answer && rows.length > 0 && (
          <CandleChart rows={rows} interval={read.answer.interval} windowMs={read.answer.windowMs} to={block?.readAt ?? rows[rows.length - 1].t} unit={unit} label={`Candles of ${pair.name}`} />
        )}
      </Panel>
    </div>
  );
}
