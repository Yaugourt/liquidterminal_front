"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { SplitBar } from "@/components/socle/SplitBar";
import { formatCount, formatShare, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { usePerpsPositioningMarket, type PerpsPositioningMarket, type PositioningMarket } from "@/services/perps";
import { NoData } from "../../shared/checkup/NoData";
import { StatusLine } from "../../shared/checkup/StatusLine";
import { useMatchedReadState } from "../../shared/read";
import { useBlockPanel } from "../../shared/useBlockPanel";
import { doorToTab, marketText } from "../../shared/labels";
import { traderFacts } from "../model";
import { useReportedRead } from "../reads";

const pick = (answer: PerpsPositioningMarket) => answer.now;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: PositioningMarket) => data.row === null;

/**
 * What the cohort of top traders holds on this market now: long and short exposure, how many wallets, the lean and the
 * share of the open interest. Native markets only: the cohort is read from the exchange's own leaderboard, which
 * covers no HIP-3 market, so the page never mounts this panel there. A native coin the cohort holds nothing on is an
 * empty panel, not zeros.
 */
export function TradersPanel({ market }: { market: string }) {
  const hook = usePerpsPositioningMarket(market);
  const read = useMatchedReadState(hook, (answer) => answer.market.toLowerCase() === market.toLowerCase());
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const now = read.data?.now.data ?? null;
  useReportedRead("traders", state.readAt);
  const facts = useMemo(() => (now ? traderFacts(now) : null), [now]);
  const claim = facts ? `The top traders hold ${formatUsdFigure(facts.longNotional)} long and ${formatUsdFigure(facts.shortNotional)} short on ${marketText(market)}, ${formatShare(facts.longShare, 1)} of it long.` : undefined;

  if (read.data && !read.hasError && state.status === "empty") return <StatusLine title="Top traders">{`The top traders hold no position on ${marketText(market)}.`}</StatusLine>;

  return (
    <Panel
      id="perps-mkt-traders"
      door={doorToTab("Positioning")}
      title="Top traders"
      suffix={now ? `${formatCount(now.cohortSize)} wallets followed` : undefined}
      capture={{ filename: "market-top-traders", claim }}
      figures={
        facts && (
          <Figures>
            <Figure label="Long" value={formatUsdFigure(facts.longNotional)} sub={`${formatCount(facts.longCount)} wallets`} />
            <Figure size="sm" label="Short" value={formatUsdFigure(facts.shortNotional)} sub={`${formatCount(facts.shortCount)} wallets`} />
            <Figure size="sm" label="Net" value={formatUsdFigure(facts.netNotional, { signed: true })} sub="long minus short" />
            <Figure size="sm" label="Lean" value={facts.longShare === null ? <NoData reason="The cohort holds no exposure here" /> : `${formatShare(facts.longShare, 1)} long`} sub={facts.rank === null ? undefined : `rank ${formatCount(facts.rank)} of ${formatCount(facts.coins)} coins`} />
            <Figure size="sm" label="Long, of open interest" value={facts.shareOfOi.long === null ? <NoData reason="The open interest of this market is not known" /> : formatShare(facts.shareOfOi.long, 1)} sub={facts.shareOfOi.short === null ? undefined : `short ${formatShare(facts.shareOfOi.short, 1)}`} />
          </Figures>
        )
      }
      legend={facts && <Legend items={[{ label: "Long", tone: "native" }, { label: "Short", tone: "muted" }, { label: "Wallets of the leaderboard cohort only" }]} />}
      skeleton="kpis"
      skeletonSize={5}
      {...state}
    >
      {facts && (
        <SplitBar
          parts={[
            { value: facts.longNotional, tone: "native" },
            { value: facts.shortNotional, tone: "muted" },
          ]}
        />
      )}
    </Panel>
  );
}
