"use client";

import { Panel } from "@/components/socle/Panel";
import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import type { BuybacksGlance, HypeBlock } from "@/services/hype";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { Address, ReadNotes, Tile, Tiles, Val } from "../../shared/bits";
import { countText, dayText, hypeText, priceText, shareText, signedUsdText, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import type { HypePanelProps } from "../../shared/panel";

export function GlancePanel({ block, state }: { block: HypeBlock<BuybacksGlance> | null; state: HypePanelProps }) {
  const d = block?.data;
  return (
    <Panel id="buybacks-glance" title="Assistance Fund at a glance" flush {...state} capture={{ filename: "hype-assistance-fund-glance" }} legend={<>{d && <Address address={d.address} />}<Key>Average entry and cost: computed by Hyperliquid, not recomputed</Key><ReadNotes block={block} /></>} skeleton="kpis" skeletonSize={6} reserveHeight={320}>
      {d && (
        <Tiles columns={3}>
          <Tile label="Held, HYPE" value={hypeText(d.heldHype)} lines={[{ label: "Of max supply", value: <Val text={shareText(d.shareOfMaxSupply)} reason="Maximum supply not read" /> }]} />
          <Tile label="Value at the price" value={<Val text={usdText(d.valueUsd)} reason="Price not read" />} lines={[{ label: "Price", value: <Val text={priceText(d.priceUsd)} reason="Not read" /> }]} />
          <Tile
            label="Cost"
            value={<Val text={usdText(d.averageEntry?.costBasisUsd)} reason="Hyperliquid gave no entry" />}
            lines={[
              { label: "Average entry", value: <Val text={priceText(d.averageEntry?.usd)} reason="Not given" /> },
              { label: "Value less cost", value: <Val text={signedUsdText(d.unrealisedUsd)} reason="Needs the price and the entry" /> },
            ]}
          />
          {d.bought ? (
            <Tile
              label={`Bought, ${dayText(d.bought.from)} to ${dayText(d.bought.to)}`}
              value={usdText(d.bought.usd)}
              lines={[
                { label: "HYPE", value: hypeText(d.bought.hype) },
                { label: "Average price", value: <Val text={priceText(d.bought.averagePriceUsd)} reason="Nothing bought" /> },
                { label: "Days read", value: `${d.bought.daysRead} of ${d.bought.daysExpected}` },
              ]}
            />
          ) : (
            <Tile label="Bought over the full days" value={<NoData reason="No full day was read yet" />} lines={[]} />
          )}
          {d.today ? (
            <Tile
              label={`Bought ${dayText(d.today.day)}, in progress`}
              value={usdText(d.today.usd)}
              lines={[
                { label: "HYPE", value: hypeText(d.today.hype) },
                { label: "Executions", value: countText(d.today.fills) },
                { label: "Last at", value: d.today.lastFillAt === null ? <NoData reason="No purchase yet" /> : `${formatUtcClock(d.today.lastFillAt)} UTC` },
              ]}
            />
          ) : (
            <Tile label="Bought in the day in progress" value={<NoData reason="The day in progress was not read" />} lines={[]} />
          )}
          <Tile
            label="Other tokens"
            value={d.otherTokens ? countText(d.otherTokens.count) : <NoData reason="Not read" />}
            lines={d.otherTokens ? [{ label: "Value", value: usdText(d.otherTokens.valueUsd) }, { label: "Of value held", value: <Val text={shareText(d.otherTokens.shareOfValue)} reason="Price not read" /> }] : []}
          />
        </Tiles>
      )}
    </Panel>
  );
}
