"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount, formatPct } from "@/lib/formatters/numberFormatting";
import type { NewMarketVolume } from "@/services/hip3/new-market-volume";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AgeDots } from "./AgeDots";
import { headlineKept, KEPT_MIN_MARKETS, keptFigures, CANDLE_EMPTY } from "./model";

const EXPECTED = ["hyperliquid"] as const;
/** Only mounted when the back has the route, so the block is there once the answer is. */
const pick = (answer: NewMarketVolume) => answer.block!;
const share = (value: number) => formatPct(value, { decimals: 0, fallback: "" });

/** Does a new market keep its volume? */
export function NewMarketPanel({ read }: { read: ReadState<NewMarketVolume> }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.block ?? null;
  const data = block?.data ?? null;
  const nothing = block ? CANDLE_EMPTY[block.reasons[0]] : undefined;
  const markets = data?.markets ?? [];
  const kept = keptFigures(markets);
  const headline = headlineKept(kept);
  const few = data !== null && headline === null;

  return (
    <Panel
      id="hip3-new-market-volume"
      title="Volume after listing"
      suffix="does a new market keep it?"
      capture={{ filename: "hip3-volume-after-listing", claim: headline ? `The middle HIP-3 market kept ${share(headline.median!)} of its first-day volume at day ${headline.age} (${formatCount(headline.markets)} markets).` : undefined }}
      figures={
        headline && (
          <Figures>
            {kept.map((entry) => (
              <Figure key={entry.age} label={`Day ${entry.age} against day 1`} value={share(entry.median!)} sub={`middle of ${formatCount(entry.markets)} markets`} />
            ))}
          </Figures>
        )
      }
      legend={
        data &&
        headline && (
          <Legend
            items={[
              { label: "A dot: a market's volume that UTC day, log scale", tone: "hip3" },
              { label: "Line: the column's middle; columns hold different markets" },
              { label: `${formatCount(headline.lower)} of ${formatCount(headline.markets)} traded less on day ${headline.age} than on day 1` },
              ...(data.fromCandles > 0 ? [{ label: `${formatCount(data.fromCandles)} of ${formatCount(data.fromCandles + data.fromTable)} figures are a day candle, units times closing price`, captureHide: true }] : []),
              ...(data.pending > 0 ? [{ label: `${formatCount(data.pending)} days still to be read`, captureHide: true }] : []),
              { label: "Delisted markets included", captureHide: true },
              { label: "Hyperliquid daily candles: nothing found missing, delisted markets included", captureHide: true },
            ]}
          />
        )
      }
      skeleton="block"
      reserveHeight={350}
      {...state}
      status={nothing || few ? "empty" : state.status}
      emptyLabel={nothing ?? (few ? `Fewer than ${KEPT_MIN_MARKETS} markets have both days so far` : undefined)}
    >
      {headline && <AgeDots markets={markets} height={phone ? 250 : 190} />}
    </Panel>
  );
}
