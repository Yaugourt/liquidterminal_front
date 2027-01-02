"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { BuybackPrices, HypeBlock } from "@/services/hype";
import { formatCompactAxis } from "../../shared/axis";
import { BarChart } from "../../shared/BarChart";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { dayText, hypeText, plural, priceText, shareText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { DAYS_NEEDED, priceBins } from "../prices";

const HEIGHT = 230;
const short = (usd: number) => `$${Number(usd.toFixed(1))}`;

/** Where on the price scale did the fund's HYPE come from? The HYPE bought by price. */
export function PriceBinsPanel({ block, state }: { block: HypeBlock<BuybackPrices> | null; state: HypePanelProps }) {
  const data = block?.data;
  const bins = data ? priceBins(data.days) : [];
  const total = bins.reduce((sum, bin) => sum + bin.hype, 0);
  const spent = data?.days.reduce((sum, row) => sum + row.boughtUsd, 0) ?? 0;
  const most = bins.reduce<(typeof bins)[number] | null>((top, bin) => (top === null || bin.hype > top.hype ? bin : top), null);
  return (
    <Panel
      id="buybacks-price-bins"
      title="At what prices did the fund buy?"
      suffix={bins.length > 0 && data ? `${dayText(data.days[0].day)} to ${dayText(data.days[data.days.length - 1].day)}` : undefined}
      {...state}
      status={data && bins.length === 0 ? "empty" : state.status}
      emptyLabel={`Not collected yet, ${DAYS_NEEDED} days needed`}
      capture={{ filename: "hype-buybacks-by-price" }}
      figures={
        most ? (
          <Figs>
            <Fig lead label="Average price paid" value={priceText(spent / total)} sub={`${hypeText(total)} HYPE`} />
            <Fig label="The largest part at" value={`${short(most.from)} to ${short(most.to)}`} sub={`${shareText(most.hype / total)} of the HYPE`} />
          </Figs>
        ) : null
      }
      legend={
        data && (
          <>
            <Key ink="violet">HYPE bought, each day counted at its average price</Key>
            <ReadNotes block={block} />
          </>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {bins.length > 0 && (
        <RowFill height={HEIGHT}>
          {(height) => (
            <BarChart
              height={height}
              slots={bins.map((bin) => ({ key: String(bin.from), mark: short(bin.from), stacks: [[{ value: bin.hype, ink: "violet" }]] }))}
              label="HYPE bought by the Assistance Fund by the average price of the day"
              axisText={formatCompactAxis}
              totalText={hypeText}
              top={Math.max(...bins.map((bin) => bin.hype)) * 1.08}
              tip={(i) => (
                <>
                  <TipTitle>{`${short(bins[i].from)} to ${short(bins[i].to)}`}</TipTitle>
                  <TipLine><TipFigure label="HYPE" value={`${hypeText(bins[i].hype)}, ${shareText(bins[i].hype / total)}`} /></TipLine>
                  <TipLine><TipFigure label="On" value={plural(bins[i].days, "day")} /></TipLine>
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
