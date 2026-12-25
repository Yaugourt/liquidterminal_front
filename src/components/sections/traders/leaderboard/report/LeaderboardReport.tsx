"use client";

import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet, type ReportFinding } from "@/components/socle/ReportSheet";
import type { TradersLeaderboard } from "@/services/traders";
import { ReportFigure } from "../../../perpetuals/shared/report-parts";
import { countText, stampText, usdText, WINDOW_TEXT } from "../../shared/labels";

/**
 * The Report of the Leaderboard: the populations the ranking describes and how the ranks hold over time, written as
 * sentences about groups of accounts. It names no account and comments on no rank.
 */
export function LeaderboardReport({ data, readAt }: { data: TradersLeaderboard; readAt: number }) {
  const g = data.glance.data;
  const s = data.staying.data;
  const weekMonth = s?.pairs.find((pair) => pair.a === "week" && pair.b === "month") ?? null;
  const notRead = (what: string) => <p className="text-text-secondary">{`${what} could not be read for this Report.`}</p>;
  const findings: ReportFinding[] = [
    ...(g ? [{ id: "traded", text: `${countText(g.traded)} of the ${countText(g.listed)} accounts Hyperliquid lists traded over the ${WINDOW_TEXT[g.window].toLowerCase()} window.` }] : []),
    ...(g?.ranked ? [{ id: "ranked", text: `The data source ranks ${countText(g.ranked.count)} addresses that traded over the same window.` }] : []),
    ...(s && weekMonth ? [{ id: "staying", text: `${countText(weekMonth.count)} of the ${s.top} largest weekly gains are also among the ${s.top} largest of the month; ${countText(s.allFour)} are in all four windows.` }] : []),
  ];

  return (
    <ReportSheet
      kicker="Traders"
      title="How the ranking of Hyperliquid accounts holds"
      deck="Two rankings never mixed: the accounts Hyperliquid lists, and every address the data source saw trade."
      readAt={new Date(readAt)}
      findings={findings}
      sources={[
        { n: 1, label: "Hyperliquid, public ranking file (listed accounts, values, results per window)" },
        { n: 2, label: "The data source, ranking of addresses that traded" },
      ]}
    >
      <ReportChapter id="populations" n={1} subject="Listed accounts" title="Who the ranking covers">
        {g ? (
          <p>{`Hyperliquid's ranking file lists ${countText(g.listed)} accounts. Over the ${WINDOW_TEXT[g.window].toLowerCase()} window ${countText(g.traded)} of them traded and are ranked; ${countText(g.noVolume)} had no volume and are kept apart. ${countText(g.roiFloor.eligible)} are above the ROI floor (an account from ${usdText(g.roiFloor.value)} with ${usdText(g.roiFloor.volume)} of volume). The file is a floor, never the number of traders.`}</p>
        ) : (
          notRead("The ranking file")
        )}
      </ReportChapter>
      <ReportChapter id="ranked" n={2} subject="Addresses that traded" title="The wider ranking">
        {g?.ranked ? (
          <p>{`The data source ranks ${countText(g.ranked.count)} addresses with at least one fill over the window${g.ranked.rankedAt ? ` (ranking of ${stampText(g.ranked.rankedAt)})` : ""}. It ranks from the largest down only, so its losses cannot be read from it.`}</p>
        ) : (
          notRead("The data source's ranking for this window")
        )}
      </ReportChapter>
      <ReportChapter
        id="staying"
        n={3}
        subject="Listed accounts"
        title="Staying at the top"
        figure={
          s && (
            <ReportFigure label="Figure 1" caption={`Accounts among the ${s.top} largest gains of two windows`} note={`Listed accounts in gain over both windows. One scale: the ${s.top} of a list.`}>
              <RankBar
                caption={`Accounts among the ${s.top} largest gains of two windows`}
                head={["Among the largest gains of both", "", "Accounts"]}
                max={s.top}
                rows={[
                  ...s.pairs.map((pair) => ({
                    id: `${pair.a}-${pair.b}`,
                    label: `${WINDOW_TEXT[pair.a]} and ${WINDOW_TEXT[pair.b].toLowerCase()}`,
                    segments: pair.count > 0 ? [{ value: pair.count, tone: "native" as const }] : [],
                    value: countText(pair.count),
                  })),
                  { id: "all-four", label: "All four windows", segments: s.allFour > 0 ? [{ value: s.allFour, tone: "native" as const }] : [], value: countText(s.allFour) },
                ]}
              />
            </ReportFigure>
          )
        }
      >
        {s ? (
          <p>{`${weekMonth ? `${countText(weekMonth.count)} of the ${s.top} largest weekly gains are also among the ${s.top} largest of the month. ` : ""}${countText(s.allFour)} accounts are among the ${s.top} largest gains of all four windows.`}</p>
        ) : (
          notRead("The ranking file")
        )}
      </ReportChapter>
    </ReportSheet>
  );
}
