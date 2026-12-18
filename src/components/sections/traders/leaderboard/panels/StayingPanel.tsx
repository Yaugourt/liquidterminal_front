"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { RankBar } from "@/components/socle/RankBar";
import type { LeaderboardStaying, TradersLeaderboard } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, WINDOW_TEXT } from "../../shared/labels";
import type { LeaderboardRead } from "../read";

const pick = (answer: TradersLeaderboard) => answer.staying;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: LeaderboardStaying) => data.pairs.every((pair) => pair.count === 0) && data.allFour === 0;

const pairText = (a: string, b: string) => `${a} and ${b.toLowerCase()}`;

/**
 * Staying at the top: for each pair of windows, how many accounts are among the 100 largest gains of both, and how many
 * are in all four. The bars share one scale, the 100 of a list; a pair with no account draws no bar.
 */
export function StayingPanel({ read }: { read: LeaderboardRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.staying.data ?? null;
  const top = data?.top ?? 100;
  const rows = data
    ? [
        ...data.pairs.map((pair) => ({
          id: `${pair.a}-${pair.b}`,
          label: pairText(WINDOW_TEXT[pair.a], WINDOW_TEXT[pair.b]),
          segments: pair.count > 0 ? [{ value: pair.count, tone: "native" as const }] : [],
          value: countText(pair.count),
        })),
        { id: "all-four", label: "All four windows", segments: data.allFour > 0 ? [{ value: data.allFour, tone: "native" as const }] : [], value: countText(data.allFour) },
      ]
    : [];
  const weekMonth = data?.pairs.find((pair) => pair.a === "week" && pair.b === "month") ?? null;

  return (
    <Panel
      id="traders-staying"
      title="Staying at the top"
      suffix={`the ${top} largest gains`}
      capture={{ filename: "traders-staying-at-the-top", claim: weekMonth ? `${weekMonth.count} of the ${top} largest weekly gains are also among the ${top} largest of the month.` : undefined }}
      figures={
        data ? (
          <Figures>
            <Figure label="Week and month" value={countText(weekMonth?.count ?? null)} sub={`of ${top}`} />
            <Figure label="All four windows" value={countText(data.allFour)} sub={`of ${top}`} />
          </Figures>
        ) : undefined
      }
      legend={
        <Legend
          items={[
            { label: "Listed accounts that traded, in gain over the window" },
            { label: `One scale: the ${top} of a list` },
            { label: "Day: last 24 hours or calendar day, not said by the file" },
          ]}
        />
      }
      emptyLabel="No listed account is in gain over these windows"
      skeleton="rows"
      skeletonSize={7}
      {...state}
    >
      <RankBar rows={rows} max={top} head={["Among the largest gains of both", "", "Accounts"]} caption={`Accounts among the ${top} largest gains of two windows`} />
    </Panel>
  );
}
