"use client";

import { RankBar } from "@/components/socle/RankBar";
import { ReportChapter, ReportSheet, type ReportFinding } from "@/components/socle/ReportSheet";
import type { Block, TradersLeaderboard } from "@/services/traders";
import type { WinRate } from "@/services/traders/win-rate";
import { ReportFigure } from "../../../perpetuals/shared/report-parts";
import { countText, missingText, oldText, signedUsdText, stampText, usdText, WINDOW_TEXT } from "../../shared/labels";
import { WinRateDots } from "../panels/WinRateDots";
import { winRateClaim, winRateDots } from "../win-rate";

/**
 * The Report of the Leaderboard: the populations the ranking describes and how the ranks hold over time, written as
 * sentences about groups of accounts, and the win rate of the most active addresses against their result. It names no account and comments on no rank.
 */
export function LeaderboardReport({ data, winRate, readAt }: { data: TradersLeaderboard; winRate: Block<WinRate> | null; readAt: number }) {
  const g = data.glance.data;
  const s = data.staying.data;
  const w = winRate?.data && winRate.data.traders.length > 0 ? winRate.data : null;
  const claim = w ? winRateClaim(w) : null;
  const drawn = w ? winRateDots(w) : null;
  const medians = w ? [w.often, w.others].map((side) => signedUsdText(side.medianResult) || "none") : [];
  const weekMonth = s?.pairs.find((pair) => pair.a === "week" && pair.b === "month") ?? null;
  const notRead = (what: string, block: Block<unknown>) => <p className="text-text-secondary">{missingText(what, block)}</p>;
  const findings: ReportFinding[] = [
    ...(g ? [{ id: "traded", text: `${countText(g.traded)} of the ${countText(g.listed)} accounts Hyperliquid lists traded over the ${WINDOW_TEXT[g.window].toLowerCase()} window.` }] : []),
    ...(g?.ranked ? [{ id: "ranked", text: `The data source ranks ${countText(g.ranked.count)} addresses that traded over the same window.` }] : []),
    ...(s && weekMonth ? [{ id: "staying", text: `${countText(weekMonth.count)} of the ${s.top} largest weekly gains are also among the ${s.top} largest of the month; ${countText(s.allFour)} are in all four windows.` }] : []),
    ...(claim ? [{ id: "win-rate", text: claim }] : []),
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
        ...(w ? [{ n: 3, label: `The data source, lists of the last ${w.hours} hours by volume and by trades${winRate?.readAt ? `, read ${stampText(winRate.readAt)}` : ""}` }] : []),
      ]}
    >
      <ReportChapter id="populations" n={1} subject="Listed accounts" title="Who the ranking covers">
        {g ? (
          <p>{`Hyperliquid's ranking file lists ${countText(g.listed)} accounts. Over the ${WINDOW_TEXT[g.window].toLowerCase()} window ${countText(g.traded)} of them traded and are ranked; ${countText(g.noVolume)} had no volume and are kept apart. ${countText(g.roiFloor.eligible)} are above the ROI floor (an account from ${usdText(g.roiFloor.value)} with ${usdText(g.roiFloor.volume)} of volume). The file is a floor, never the number of traders.${oldText(data.glance)}`}</p>
        ) : (
          notRead("The ranking file", data.glance)
        )}
      </ReportChapter>
      <ReportChapter id="ranked" n={2} subject="Addresses that traded" title="The wider ranking">
        {g?.ranked ? (
          <p>{`The data source ranks ${countText(g.ranked.count)} addresses with at least one fill over the window${g.ranked.rankedAt ? ` (ranking of ${stampText(g.ranked.rankedAt)})` : ""}. It ranks from the largest down only, so its losses cannot be read from it.`}</p>
        ) : (
          notRead("The data source's ranking for this window", data.glance)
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
          <p>{`${weekMonth ? `${countText(weekMonth.count)} of the ${s.top} largest weekly gains are also among the ${s.top} largest of the month. ` : ""}${countText(s.allFour)} accounts are among the ${s.top} largest gains of all four windows.${oldText(data.staying)}`}</p>
        ) : (
          notRead("The ranking file", data.staying)
        )}
      </ReportChapter>
      {w && drawn && (
        <ReportChapter
          id="win-rate"
          n={4}
          subject="The most active addresses"
          title="Winning often against earning"
          figure={
            <ReportFigure label={`Figure ${s ? 2 : 1}`} caption={`Win rate against net result over ${w.hours} hours, ${countText(w.traders.length)} addresses`} note={`Across: share of the trades won, the dashed line at half. Up and down: net result.${drawn.dots.some((dot) => dot.held) ? " A ring is past the scale, held at its edge." : ""}${drawn.dots.some((dot) => dot.vault) ? " In amber, a vault." : ""}`}>
              <WinRateDots dots={drawn.dots} bound={drawn.bound} height={280} label={`Win rate against result over ${w.hours} hours, ${countText(w.traders.length)} addresses`} />
            </ReportFigure>
          }
        >
          <p>{`${claim ?? "No address won more than half of its trades."} The median result is ${medians[0]} for the first group and ${medians[1]} for the second. The addresses are the 50 with most volume and the 50 with most trades of the last ${w.hours} hours: chosen by activity, not by result, and not all the traders. ${countText(w.tooFewTrades)} with under ${w.minTrades} trades are left out. An address is not a person. The data source does not say what it counts as a trade here, nor whether fees are in the result.${oldText(winRate)}`}</p>
        </ReportChapter>
      )}
    </ReportSheet>
  );
}
