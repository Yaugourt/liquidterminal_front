"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { SplitBar } from "@/components/socle/SplitBar";
import type { TradersExposure, TradersLiquidated } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, pctText, shortCountText, usdText } from "../../shared/labels";
import type { ExposureRead } from "../read";

const pick = (answer: TradersExposure) => answer.liquidated;
const EXPECTED = ["liquidterminal"] as const;
const isEmpty = (data: TradersLiquidated) => data.events === 0;

/**
 * The wallets liquidated in the last 24 hours, from our own liquidation table (every wallet of Hyperliquid, not only the
 * cohort), read at its own time. Longs are green and shorts red here as everywhere on the page; the legend says "longs
 * liquidated". The positions above are read at another time.
 */
export function ExposureLiquidatedPanel({ read }: { read: ExposureRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.liquidated.data ?? null;
  if (!data) return <Panel id="traders-exposure-liquidated" title="Liquidated wallets" skeleton="kpis" skeletonSize={4} {...state} />;
  const short = shortCountText(data);
  return (
    <Panel
      id="traders-exposure-liquidated"
      title="Liquidated wallets"
      suffix={`${data.hours}h`}
      capture={{ filename: "traders-exposure-liquidated", claim: `${short ? "At least " : ""}${countText(data.wallets)} wallets were liquidated on Hyperliquid in ${data.hours} hours, for ${usdText(data.notional)}.` }}
      legend={<Legend items={[{ label: "Longs liquidated", tone: "up" }, { label: "Shorts liquidated", tone: "down" }, { label: "All wallets of Hyperliquid, not the cohort" }, { label: "Event: one address in one transaction" }, ...(short ? [{ label: short }] : [])]} />}
      emptyLabel="No liquidation in the window"
      skeleton="kpis"
      skeletonSize={4}
      {...state}
    >
      <div className="flex flex-col gap-5">
        <Figures>
          <Figure label="Wallets liquidated" value={countText(data.wallets)} sub={`${countText(data.walletsRepeat)} more than once`} />
          <Figure label="Events" size="sm" value={countText(data.events)} sub={`${countText(data.longs)} longs, ${countText(data.shorts)} shorts`} />
          <Figure label="Notional liquidated" size="sm" value={usdText(data.notional)} sub={`in ${data.hours} hours`} />
          <Figure label="Largest event" size="sm" value={usdText(data.largest)} sub="one address, one transaction" />
        </Figures>
        <div className="flex flex-col gap-1.5">
          <SplitBar parts={[{ value: data.longs, tone: "up" }, { value: data.shorts, tone: "down" }]} />
          <span className="text-[12px] leading-4 text-text-secondary">{`${pctText(data.events > 0 ? data.longs / data.events : null)} longs, ${pctText(data.events > 0 ? data.shorts / data.events : null)} shorts, by events`}</span>
        </div>
      </div>
    </Panel>
  );
}
