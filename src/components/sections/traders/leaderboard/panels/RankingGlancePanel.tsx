"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import type { LeaderboardGlance, TradersLeaderboard } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { clockText, countText, usdText, WINDOW_SHORT, WINDOW_TEXT } from "../../shared/labels";
import type { LeaderboardRead } from "../read";

const pick = (answer: TradersLeaderboard) => answer.glance;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;
const isEmpty = (data: LeaderboardGlance) => data.listed === 0;

/**
 * The ranking at a glance, for the window the table shows: each count said once. The listed accounts that traded (the
 * rows the table ranks), the addresses the data source ranks over the same window, and the accounts above the ROI
 * floor. The shares in gain and in loss are on the Overview, not repeated here.
 */
export function RankingGlancePanel({ read }: { read: LeaderboardRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const block = read.data?.glance ?? null;
  const g = block?.data ?? null;
  if (!block || !g) return <Panel id="traders-ranking-glance" title="Ranking at a glance" flush skeleton="kpis" skeletonSize={3} {...state} />;
  const w = WINDOW_SHORT[g.window];

  return (
    <Panel
      id="traders-ranking-glance"
      title="Ranking at a glance"
      suffix={WINDOW_TEXT[g.window].toLowerCase()}
      flush
      skeleton="kpis"
      skeletonSize={3}
      emptyLabel="The ranking file lists no account"
      capture={{ filename: "traders-ranking-glance", claim: `${countText(g.traded)} accounts listed by Hyperliquid traded, ${w}.` }}
      legend={
        <Legend
          items={[
            { label: "Listed: rows of Hyperliquid's ranking file, a floor" },
            { label: "Ranked: every address with a fill, by the data source" },
            ...(g.window === "day" ? [{ label: "Day: last 24 hours or calendar day, not said by the file" }] : []),
            { label: "Window start not given by the sources" },
          ]}
        />
      }
      door={{ label: "In gain and in loss", href: "/traders" }}
      {...state}
    >
      <Ribbon count={3}>
        <RibbonCell
          label={`Listed accounts that traded, ${w}`}
          value={countText(g.traded)}
          lines={[
            { label: "Listed", value: countText(g.listed) },
            { label: "No volume, apart", value: countText(g.noVolume) },
          ]}
        />
        <RibbonCell
          label={`Addresses ranked, ${w}`}
          value={g.ranked ? countText(g.ranked.count) : <NoData reason={g.window === "day" ? "The data source ranks 7 days, 30 days and all time" : "The data source's ranking could not be read"} />}
          lines={g.ranked?.rankedAt ? [{ label: "Ranking of", value: clockText(g.ranked.rankedAt) }] : []}
        />
        <RibbonCell
          label={`ROI shown, ${w}`}
          value={countText(g.roiFloor.eligible)}
          lines={[
            { label: "Account from", value: usdText(g.roiFloor.value) },
            { label: "Volume from", value: usdText(g.roiFloor.volume) },
          ]}
        />
      </Ribbon>
    </Panel>
  );
}
