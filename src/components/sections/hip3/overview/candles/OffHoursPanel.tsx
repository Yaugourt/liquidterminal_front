"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount, formatPct } from "@/lib/formatters/numberFormatting";
import type { OffHours } from "@/services/hip3/off-hours";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { ClosedDots } from "./ClosedDots";
import { OFF_HOURS_MIN_DAYS, offHoursSummary, CANDLE_EMPTY } from "./model";

const EXPECTED = ["hyperliquid"] as const;
/** Only mounted when the back has the route, so the block is there once the answer is. */
const pick = (answer: OffHours) => answer.block!;
const share = (value: number) => formatPct(value, { decimals: 0, fallback: "" });

/** How much of stock trading happens while New York is closed? */
export function OffHoursPanel({ read }: { read: ReadState<OffHours> }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.block ?? null;
  const data = block?.data ?? null;
  const nothing = block ? CANDLE_EMPTY[block.reasons[0]] : undefined;
  const days = data?.days ?? [];
  const summary = data ? offHoursSummary(days) : null;
  const few = data !== null && summary === null;

  return (
    <Panel
      id="hip3-off-hours"
      title="Stocks while New York is closed"
      suffix="share of volume"
      capture={{ filename: "hip3-volume-while-new-york-closed", claim: summary ? `${share(summary.share)} of the top HIP-3 stock markets' volume came with New York closed (${formatCount(summary.days)} days).` : undefined }}
      figures={
        summary && (
          <Figures>
            <Figure label="Traded while closed" value={share(summary.share)} sub={`of the volume, ${formatCount(summary.days)} days`} />
            {summary.tradingShare !== null && <Figure label="On NYSE trading days" value={share(summary.tradingShare)} sub={`${formatCount(summary.tradingDays)} days`} />}
            <Figure label="Weekends and holidays" value={share(summary.closedDaysShare)} sub="of all the volume" />
          </Figures>
        )
      }
      legend={
        summary && (
          <Legend
            items={[
              { label: "Dot: an NYSE trading day", tone: "hip3" },
              { label: "Ring: weekend or holiday" },
              { label: "Dotted: trading days together" },
              { label: "New York dates, open 9:30 to 16:00 (9:00 hour counted whole)" },
              { label: `${formatCount(data!.markets.length)} largest HIP-3 stock markets at the last read: ${data!.markets.join(", ")}`, captureHide: true },
              { label: "Hourly candles: nothing missing here (Hyperliquid keeps the last 5,000, about 208 days)", captureHide: true },
            ]}
          />
        )
      }
      skeleton="block"
      reserveHeight={320}
      {...state}
      status={nothing || few ? "empty" : state.status}
      emptyLabel={nothing ?? (few ? `Fewer than ${OFF_HOURS_MIN_DAYS} days read so far` : undefined)}
    >
      {summary && <ClosedDots days={days} usual={summary.tradingShare} height={phone ? 230 : 190} />}
    </Panel>
  );
}
