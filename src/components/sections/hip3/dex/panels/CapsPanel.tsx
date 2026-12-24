"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { RankBar } from "@/components/socle/RankBar";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3DexPage } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { perpetualsDoor } from "../../shared/doors";
import { pctText } from "../../shared/labels";
import { MarketLink } from "../MarketLink";
import type { Hip3DexPageRead } from "../read";

const pick = (answer: Hip3DexPage) => answer.caps;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;

/**
 * How full the DEX is against its own cap, and which of its markets are nearest theirs (the fullest eight). The bar is the
 * share of the market's own cap its open interest uses, on a scale of 0 to 100. A market without a cap of its own is not
 * ranked, and a DEX whose ceilings are not read says so in its figure, not with a bar at zero.
 */
export function CapsPanel({ read, dex }: { read: Hip3DexPageRead; dex: string }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const caps = read.data?.caps.data ?? null;
  const reasons = read.data?.caps.reasons ?? [];
  if (!caps) return null;
  const limitsOff = reasons.includes("HIP3_LIMITS_OFF");
  const capReason = limitsOff ? "The open interest caps are switched off" : "The open interest cap of this DEX is not read";
  const nearest = caps.marketCaps.nearest;
  const fullest = caps.marketCaps.fullest;
  const claim = fullest ? `${dex}: ${fullest.market.slice(fullest.market.indexOf(":") + 1)} has used ${pctText(fullest.usedPct / 100)} of its own open interest cap; ${formatCount(caps.marketCaps.overHalf)} of ${formatCount(caps.marketCaps.liveWithCap)} live markets are above half.` : undefined;

  return (
    <Panel
      id="hip3-dex-caps"
      title="Nearest their cap"
      suffix="open interest"
      capture={{ filename: `hip3-dex-${dex}-caps`, claim }}
      figures={
        <Figures>
          <Figure label="DEX cap used" value={caps.dex === null ? <NoData reason={capReason} /> : caps.dex.usedPct === null ? <NoData reason="The cap of this DEX is 0" /> : pctText(caps.dex.usedPct / 100)} sub={caps.dex?.totalUsd != null ? `of ${formatUsdFigure(caps.dex.totalUsd)}` : undefined} />
          <Figure label="Room left" size="sm" value={caps.dex?.roomUsd == null ? <NoData reason={capReason} /> : formatUsdFigure(caps.dex.roomUsd)} />
          <Figure label="Markets over half" size="sm" value={`${formatCount(caps.marketCaps.overHalf)} of ${formatCount(caps.marketCaps.liveWithCap)}`} sub="past half their cap" />
        </Figures>
      }
      legend={<Legend items={[{ label: "Share of the market's own cap used" }, ...(caps.marketsWithCap !== null ? [{ label: `${formatCount(caps.marketsWithCap)} of ${formatCount(caps.marketsListed)} markets have a cap` }] : [])]} />}
      door={perpetualsDoor("Open interest")}
      emptyLabel="No market near a cap"
      skeleton="rows"
      skeletonSize={6}
      reserveHeight={220}
      {...state}
    >
      {nearest.length > 0 ? (
        <RankBar
          caption={`Markets of ${dex} nearest their own cap`}
          head={["Market", "", "Cap used"]}
          max={100}
          rows={nearest.map((market) => ({
            id: market.market,
            label: <MarketLink id={market.market} />,
            segments: [{ value: market.usedPct, tone: "hip3" }],
            value: pctText(market.usedPct / 100),
          }))}
        />
      ) : (
        <p className="py-2 text-[13px] leading-5 text-text-secondary">{caps.marketCaps.liveWithCap === 0 ? "No live market has a cap of its own, so none is near its cap." : "No market is near its cap."}</p>
      )}
    </Panel>
  );
}
