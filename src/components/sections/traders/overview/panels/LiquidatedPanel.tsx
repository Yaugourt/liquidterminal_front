"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { SplitBar } from "@/components/socle/SplitBar";
import type { TradersLiquidated, TradersOverview } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, usdText } from "../../shared/labels";
import type { TradersRead } from "../read";

const pick = (answer: TradersOverview) => answer.liquidated;
const EXPECTED = ["liquidterminal"] as const;
const isEmpty = (data: TradersLiquidated) => data.events === 0;

/**
 * Liquidations of the last 24 hours from our own table: events (one address liquidated in one transaction, with an
 * amount), their sides and amounts, and the distinct wallets behind them. Events and wallets are two counts, named apart.
 */
export function LiquidatedPanel({ read }: { read: TradersRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.liquidated.data ?? null;
  const claim = data ? `${countText(data.wallets)} wallets were liquidated on Hyperliquid in ${data.hours} hours, for ${usdText(data.notional)}.` : undefined;
  return (
    <Panel
      id="traders-liquidated"
      title="Liquidated wallets"
      suffix={data ? `${data.hours}h` : "24h"}
      capture={{ filename: "traders-liquidated", claim }}
      legend={<Legend items={[{ label: "Longs", tone: "up" }, { label: "Shorts", tone: "down" }, { label: "Event: one address in one transaction" }]} />}
      door={{ label: "Exposure", href: "/traders/exposure", off: true }}
      emptyLabel="No liquidation in the window"
      skeleton="kpis"
      skeletonSize={4}
      {...state}
    >
      {data && (
        <div className="flex flex-col gap-5">
          <Figures>
            <Figure label="Wallets liquidated" value={countText(data.wallets)} sub={`${countText(data.walletsRepeat)} more than once`} />
            <Figure label="Events" size="sm" value={countText(data.events)} sub={`${countText(data.longs)} longs, ${countText(data.shorts)} shorts`} />
          </Figures>
          <SplitBar
            parts={[
              { value: data.longs, tone: "up" },
              { value: data.shorts, tone: "down" },
            ]}
          />
          <Figures>
            <Figure label="Notional liquidated" size="sm" value={usdText(data.notional)} sub={`in ${data.hours} hours`} />
            <Figure label="Largest event" size="sm" value={usdText(data.largest)} sub="one address, one transaction" />
          </Figures>
        </div>
      )}
    </Panel>
  );
}
