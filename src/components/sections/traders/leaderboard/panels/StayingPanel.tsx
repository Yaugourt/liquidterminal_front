"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { RankBar } from "@/components/socle/RankBar";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import type { LeaderboardStaying, TradersLeaderboard } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, WINDOW_TEXT } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import type { LeaderboardRead } from "../read";

const pick = (answer: TradersLeaderboard) => answer.staying;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: LeaderboardStaying) => data.pairs.every((pair) => pair.count === 0) && data.allFour === 0;

const pairText = (a: string, b: string) => `${a} and ${b.toLowerCase()}`;

const COLUMNS: DataTableColumn<{ id: string; label: string; value: string }>[] = [
  { id: "pair", header: "In both lists", width: "minmax(120px,1fr)", cell: (row) => row.label },
  { id: "accounts", header: "Accounts", width: "80px", numeric: true, cell: (row) => row.value },
];

/**
 * Staying at the top: for each pair of windows, how many accounts are among the 100 largest gains of both, and how many
 * are in all four. The bars share one scale, the 100 of a list; a pair with no account draws no bar.
 */
export function StayingPanel({ read }: { read: LeaderboardRead }) {
  const form = useTwin("chart");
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
      title={form === "chart" ? "Do they stay on top?" : "Staying at the top"}
      suffix={`top ${top}`}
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
            ...(form === "chart" ? [{ label: `One scale: the ${top} of a list` }] : []),
            { label: "Day: last 24 hours or calendar day, not said by the file" },
          ]}
        />
      }
      emptyLabel="No listed account is in gain over these windows"
      skeleton="rows"
      skeletonSize={7}
      {...state}
    >
      <Twin
        form={form}
        chart={
          <ChartFill height={220}>
            {(height) => <RankBar rows={rows} max={top} head={["In both lists", "", "Accounts"]} rowHeight={Math.min(44, Math.max(28, Math.floor((height - 24) / Math.max(1, rows.length))))} caption={`Accounts among the ${top} largest gains of two windows`} />}
          </ChartFill>
        }
        table={<DataTable caption={`Accounts among the ${top} largest gains of two windows`} columns={COLUMNS} rows={rows} rowId={(row) => row.id} rowHeight={28} />}
      />
    </Panel>
  );
}
