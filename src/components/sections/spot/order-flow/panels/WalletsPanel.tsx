"use client";

import { memo, useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { RankBar } from "@/components/socle/RankBar";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import type { SpotOrderFlow } from "@/services/spot";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { AddressLink } from "../../shared/cells";
import { pairText, shareText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { TOP_WALLETS, walletLeft, WALLET_MIN } from "../charts-model";
import { useLiveOrders, type SpotFlowRead } from "../read";

const pickOrders = (answer: SpotOrderFlow) => answer.orders;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
const ROW = 30;
/** The column names above the rows. */
const HEAD = 28;

/** What is left to sell and to buy by wallet, the largest first: is the flow to come a few wallets' or many? */
export const WalletsPanel = memo(function WalletsPanel({ read }: { read: SpotFlowRead }) {
  const state = useBlockPanel(read, pickOrders, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const { at, rows } = useLiveOrders(read);
  // A phone has no room for the pair beside the address: its bars come first.
  const phone = useIsPhone();
  const facts = useMemo(() => (rows ? walletLeft(rows) : null), [rows]);
  const block = read.data?.orders ?? null;
  const complete = read.data?.orders.data?.complete ?? true;
  const note = block ? blockNote(block) : null;
  const enough = facts !== null && facts.wallets >= WALLET_MIN;

  return (
    <Panel
      id="spot-flow-wallets"
      title="TWAP left by wallet"
      suffix={facts && facts.wallets > TOP_WALLETS ? `${TOP_WALLETS} largest, est.` : "est."}
      controlWraps
      capture={{
        filename: "spot-twap-left-by-wallet",
        claim: enough ? `${formatCount(facts.top.length)} of ${formatCount(facts.wallets)} wallets held ${shareText(facts.topShare)} of what spot TWAP orders had left to execute (estimate).` : undefined,
      }}
      figures={
        enough && (
          <Figures>
            <Figure label={`Held by the ${facts.top.length} largest`} value={shareText(facts.topShare)} sub="of what is left, both sides" />
            <Figure label="Wallets" size="sm" value={formatCount(facts.wallets)} sub="with a priced order" />
          </Figures>
        )
      }
      legend={
        facts && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: "Left to buy", tone: "up" },
              { label: "Left to sell", tone: "down" },
              { label: "A bar: both sides of a wallet, one scale" },
              ...(phone ? [] : [{ label: "+N: its other pairs" }]),
              { label: "Estimate: the size left by the time elapsed, at the price of the read" },
              ...(facts.unpriced > 0 ? [{ label: `Left out, no price: ${formatCount(facts.unpriced)} ${facts.unpriced === 1 ? "order" : "orders"}` }] : []),
              ...(complete ? [] : [{ label: "The list of orders is cut: the amounts are at least these, the shares are of the orders read" }]),
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      skeletonSize={TOP_WALLETS}
      reserveHeight={HEAD + ROW * TOP_WALLETS}
      emptyLabel="No TWAP order is running"
      {...state}
    >
      {facts &&
        (enough ? (
          <div data-chart="rank" data-estimate-at={at ?? undefined} className="min-w-0">
            <RankBar
              caption="What is left to buy and to sell by running TWAP orders, by wallet, estimated"
              head={[phone ? "Wallet" : "Wallet, main pair", "", "Left, est.", "Of all"]}
              rowHeight={ROW}
              rows={facts.top.map((row) => ({
                id: row.wallet,
                label: (
                  <span className="flex items-baseline gap-2">
                    <AddressLink address={row.wallet} />
                    {!phone && <span className="text-[12px] text-text-secondary">{`${pairText(row.pairs[0])}${row.pairs.length > 1 ? ` +${formatCount(row.pairs.length - 1)}` : ""}`}</span>}
                  </span>
                ),
                segments: [
                  { value: row.buy, tone: "up" as const },
                  { value: row.sell, tone: "down" as const },
                ],
                value: volumeText(row.buy + row.sell),
                share: shareText((row.buy + row.sell) / facts.total),
              }))}
            />
          </div>
        ) : (
          <p className="text-[13px] leading-5 text-text-secondary">{`Too few wallets to rank: ${formatCount(facts.wallets)}.`}</p>
        ))}
    </Panel>
  );
});
