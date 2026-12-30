"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import type { PanelStatus } from "@/components/socle/panel-state";
import type { TradersWinRate, WinRateSide } from "@/services/traders/win-rate";
import type { ReadState } from "../../../perpetuals/shared/read";
import { Key } from "../../../vaults/shared/ink";
import { countText, signedUsdText } from "../../shared/labels";
import { winRateClaim, winRateDots } from "../win-rate";
import { WinRateDots } from "./WinRateDots";

const sideValue = (side: WinRateSide) => (side.traders === 0 ? "none" : `${countText(side.gained)} of ${countText(side.traders)}`);
const sideSub = (side: WinRateSide) => (side.medianResult === null ? "no address" : `earned. Median result ${signedUsdText(side.medianResult)}`);

/** Does winning often mean earning? The win rate of the most active addresses against their result, over 24 hours. */
export function WinRatePanel({ read, phone }: { read: ReadState<TradersWinRate>; phone: boolean }) {
  const block = read.data?.block;
  const data = block?.data ?? null;
  const { dots, bound } = data ? winRateDots(data) : { dots: [], bound: 1 };
  // Null, not false, with nothing to draw: the panel then keeps the height of its one line.
  const drawn = dots.length > 0 ? data : null;
  const held = dots.filter((dot) => dot.held).length;
  const vaults = dots.some((dot) => dot.vault);
  const failed = !block ? read.hasError && !read.isLoading : block.status === "unavailable";
  const status: PanelStatus = failed ? "error" : !block ? "loading" : data && !drawn ? "empty" : block.status === "stale" || read.isStale ? "stale" : block.status === "partial" ? "partial" : "ready";
  return (
    <Panel
      id="traders-win-rate"
      title="Winning often against earning"
      suffix={drawn ? (phone ? `${drawn.hours}h` : `one dot per address, ${drawn.hours}h`) : undefined}
      source="hypedexer"
      status={status}
      readAt={block?.readAt ?? null}
      onRetry={read.refetch}
      emptyLabel="No address with enough trades"
      skeleton="block"
      reserveHeight={400}
      capture={{ filename: "traders-win-rate-against-result", claim: drawn ? (winRateClaim(drawn) ?? undefined) : undefined }}
      figures={
        drawn && (
          <Figures>
            <Figure label="Won more than half of their trades" value={sideValue(drawn.often)} sub={sideSub(drawn.often)} />
            <Figure label="Won half or less" value={sideValue(drawn.others)} sub={sideSub(drawn.others)} />
          </Figures>
        )
      }
      legend={
        drawn && (
          <>
            <Key>Across: share of the trades won. Up and down: net result</Key>
            {vaults ? <Key ink="blue">An address</Key> : null}
            {vaults ? <Key ink="amber">A vault</Key> : null}
            {held > 0 && <Key>{`Ring: ${held} past the scale, held at its edge`}</Key>}
            <Key>Chosen by activity, not by result: the 50 with most volume and the 50 with most trades. Addresses, not people</Key>
            {drawn.tooFewTrades > 0 && <Key>{`${drawn.tooFewTrades} left out: under ${drawn.minTrades} trades`}</Key>}
            <Key>The data source does not say whether fees are in the result</Key>
          </>
        )
      }
    >
      {drawn && <WinRateDots dots={dots} bound={bound} height={phone ? 260 : 300} label={`Win rate against result over ${drawn.hours} hours, ${countText(dots.length)} addresses`} />}
    </Panel>
  );
}
