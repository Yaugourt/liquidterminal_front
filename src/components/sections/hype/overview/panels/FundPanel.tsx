"use client";

import { Panel } from "@/components/socle/Panel";
import type { HypeBlock, HypeFund } from "@/services/hype";
import { Fig, Figs, hypeDoor, ReadNotes, Val } from "../../shared/bits";
import { dayText, hypeText, priceText, shareText, usdText } from "../../shared/format";
import { FundBars, FundLegend } from "../../shared/fund";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { overviewFundSlots } from "../model";

export function FundPanel({ block, state }: { block: HypeBlock<HypeFund> | null; state: HypePanelProps }) {
  const data = block?.data;
  const buybacks = data?.buybacks ?? null;
  const slots = buybacks ? overviewFundSlots(buybacks) : [];
  return (
    <Panel
      id="hype-fund"
      title="How much does the fund buy a day?"
      {...state}
      capture={{ filename: "hype-assistance-fund" }}
      figures={
        data ? (
          <Figs>
            <Fig lead label="Held, HYPE" value={hypeText(data.heldHype)} sub={data.averageEntry ? `average entry ${priceText(data.averageEntry.usd)}` : undefined} />
            <Fig label="Value of its HYPE" value={<Val text={usdText(data.valueUsd)} reason="Price not read" />} sub={data.otherTokens?.shareOfValue != null ? `other tokens: ${shareText(data.otherTokens.shareOfValue)} of all it holds` : undefined} />
            <Fig label="Bought per day" value={<Val text={usdText(buybacks?.meanDayUsd)} reason="No full day was read" />} sub={buybacks ? `${buybacks.daysRead} of ${buybacks.daysExpected} days read` : undefined} />
          </Figs>
        ) : null
      }
      legend={
        <>
          {slots.length > 0 && <FundLegend slots={slots} />}
          {buybacks && <Key>{`Assistance Fund, ${dayText(buybacks.from)} to ${dayText(buybacks.to)}`}</Key>}
          {data?.averageEntry && <Key>Average entry: computed by Hyperliquid, not recomputed</Key>}
          <ReadNotes block={block} />
        </>
      }
      door={hypeDoor("Buybacks")}
      skeleton="block"
      reserveHeight={200}
    >
      {data && slots.length > 0 && <RowFill height={200}>{(height) => <FundBars slots={slots} measure="usd" label="HYPE bought by the Assistance Fund per UTC day, in dollars" height={height} />}</RowFill>}
    </Panel>
  );
}
