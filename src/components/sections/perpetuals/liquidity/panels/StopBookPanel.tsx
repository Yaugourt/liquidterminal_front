"use client";

import { useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatMarketPrice, formatUsdAxis } from "@/lib/formatters/numberFormatting";
import { STOP_BOOK_COINS, STOP_BOOK_REASON, stopBookOf, type StopBookCoin, type StopBookData, type StopBookRead } from "@/services/perps/stop-book";
import { Bars } from "../../../hip4/shared/Bars";
import { useIsPhone } from "../../shared/checkup/PhoneFold";
import type { ReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { axisPrice, drawable, levelRange, reachText, sizedStops, stopsText, usdText, withinUsd } from "../stop-book";

const EXPECTED = ["hypedexer"] as const;
const PICK: Readonly<Record<StopBookCoin, (answer: StopBookRead) => ReturnType<typeof stopBookOf>>> = {
  BTC: (answer) => stopBookOf(answer, "BTC"),
  ETH: (answer) => stopBookOf(answer, "ETH"),
  HYPE: (answer) => stopBookOf(answer, "HYPE"),
};
/** The switch of the paid read is off, or there is no book yet: nothing a retry would change. */
const EMPTY: Readonly<Record<string, string>> = {
  [STOP_BOOK_REASON.OFF]: "Not collected yet",
  [STOP_BOOK_REASON.WAITING]: "The first reading is not made yet",
  [STOP_BOOK_REASON.CEILING]: "Held back by the credit limits",
  [STOP_BOOK_REASON.UNREADABLE]: "The source's answer could not be read",
};
const OPTIONS = STOP_BOOK_COINS.map((coin) => ({ value: coin, label: coin }));

/** One bar a price level, the stops that sell under the stops that buy: the chart of the panel and of the Report. */
export function StopBars({ coin, data, height = 260, every = 5 }: { coin: string; data: StopBookData; height?: number; every?: number }) {
  const { levels } = data;
  const middle = levels.findIndex((level) => level.offset === 0);
  return (
    <Bars
      label={`${coin} stop orders by price level, in dollars`}
      from="start"
      minEvery={every}
      height={height}
      bars={levels.map((level) => ({
        key: String(level.offset),
        value: level.sell.usd + level.buy.usd,
        parts: [
          { value: level.sell.usd, className: "fill-down" },
          { value: level.buy.usd, className: "fill-up" },
        ],
      }))}
      marks={middle < 0 ? [] : [{ index: middle, text: `Price ${formatMarketPrice(data.price)}` }]}
      axisText={(value) => (value === 0 ? "$0" : formatUsdAxis(value))}
      slotText={(index) => (levels[index] ? axisPrice(data.price * (1 + levels[index].offset)) : "")}
      tip={(index) => {
        const level = levels[index];
        if (!level) return null;
        return (
          <>
            <TipTitle>{`${coin}, ${levelRange(data, level)}`}</TipTitle>
            <TipLine>
              <TipFigure label="Stops that sell" value={`${usdText(level.sell.usd)}, ${stopsText(level.sell.count)}`} />
            </TipLine>
            <TipLine>
              <TipFigure label="Stops that buy" value={`${usdText(level.buy.usd)}, ${stopsText(level.buy.count)}`} />
            </TipLine>
          </>
        );
      }}
    />
  );
}

export function StopKeys() {
  return (
    <>
      <span className="flex items-center gap-1.5">
        <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] bg-down" />
        Stops that sell
      </span>
      <span className="flex items-center gap-1.5">
        <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] bg-up" />
        Stops that buy
      </span>
    </>
  );
}

/** Where do the stops wait? The stop orders not yet triggered of one market, by price level. */
export function StopBookPanel({ read }: { read: ReadState<StopBookRead> }) {
  const phone = useIsPhone();
  const [coin, setCoin] = useState<StopBookCoin>("BTC");
  const state = useBlockPanel(read, PICK[coin], { expected: EXPECTED });
  const block = read.data ? stopBookOf(read.data, coin) : null;
  const data = block?.data ?? null;
  const tooFew = data !== null && !drawable(data);
  const nothing = data === null ? EMPTY[block?.reasons[0] ?? ""] : tooFew ? `Too few stop orders to draw: ${formatCount(sizedStops(data))}` : undefined;
  const drawn = data !== null && !tooFew;
  const beyond = data ? data.beyond.sell.count + data.beyond.buy.count : 0;

  return (
    <Panel
      id="perps-stop-book"
      title="Where the stops wait"
      control={<PanelSegment label="Market" options={OPTIONS} value={coin} onChange={setCoin} />}
      capture={{ filename: `perpetuals-stops-${coin.toLowerCase()}`, claim: drawn ? `${coin}: stop orders of ${usdText(withinUsd(data, "sell"))} to sell and ${usdText(withinUsd(data, "buy"))} to buy wait within ${reachText(data)} of the price.` : undefined }}
      figures={
        drawn && (
          // The image has no room for them beside the chart: its sentence gives the figures.
          <div data-capture-hide>
            <Figures>
              <Figure label={`${coin} price at the read`} value={formatMarketPrice(data.price)} sub="Hyperliquid mark" />
              <Figure label="Stops that sell" size="sm" value={usdText(withinUsd(data, "sell"))} sub={`within ${reachText(data)} of the price`} />
              <Figure label="Stops that buy" size="sm" value={usdText(withinUsd(data, "buy"))} sub={`within ${reachText(data)} of the price`} />
            </Figures>
          </div>
        )
      }
      legend={
        drawn && (
          <Legend>
            <StopKeys />
            <span>One bar: stop orders in a band of 1% of the price, size at the trigger price</span>
            <span data-capture-hide>Orders placed in the last 7 days, read every 6 hours (UTC). Take profit orders are not counted</span>
            {data.noSize > 0 && <span data-capture-hide>{`${formatCount(data.noSize)} close a whole position: no size, not drawn`}</span>}
            {beyond > 0 && <span data-capture-hide>{`${formatCount(beyond)} further than ${reachText(data)}, not drawn`}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={phone ? 230 : 260}
      {...state}
      status={nothing ? "empty" : state.status}
      emptyLabel={nothing}
    >
      {drawn ? <StopBars coin={coin} data={data} height={phone ? 230 : 260} every={phone ? 10 : 5} /> : null}
    </Panel>
  );
}

