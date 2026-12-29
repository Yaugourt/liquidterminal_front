"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { LineChart } from "@/components/socle/charts/LineChart";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Settled } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { dayWithYear } from "../../activity/labels";
import { MIN_WINDOW_RESULTS, rollingYes, YES_WINDOW_DAYS, yesFacts, type YesWindow } from "../charts-model";
import { dayText, resultsText } from "../labels";
import type { Hip4SettledRead } from "../read";

const DAY_MS = 86_400_000;

const pick = (answer: Hip4Settled) => answer.days;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;

const daysText = (count: number) => `${formatCount(count)} ${count === 1 ? "day" : "days"}`;

/** The first day of each month, as far as the windows reach. */
const monthMarks = (windows: readonly YesWindow[]) =>
  windows.flatMap((window, index) => (new Date(window.at).getUTCDate() === 1 ? [{ index, label: formatUtcDay(window.at) }] : []));

function windowTip(window: YesWindow) {
  return (
    <>
      <TipTitle>{`30 days to ${dayWithYear(window.at)}`}</TipTitle>
      <TipLine>
        {window.share === null ? (
          `Under ${MIN_WINDOW_RESULTS} results: no share`
        ) : (
          <TipFigure label="Settled to Yes" value={pctText(window.share)} />
        )}
      </TipLine>
      <TipLine>{`${formatCount(window.yes)} Yes of ${resultsText(window.results)}`}</TipLine>
      {window.partialDays > 0 && <TipLine>{`${daysText(window.partialDays)} of it not followed whole`}</TipLine>}
    </>
  );
}

/**
 * The share of the results that settled to Yes over the 30 days up to each day. No line before a first whole window, and
 * no point for a window with too few results.
 */
export function YesSharePanel({ read }: { read: Hip4SettledRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.days.data ?? null;
  const readAt = read.data?.days.readAt ?? null;
  const followedSince = read.data?.glance.data?.coverage.followedSince ?? null;
  const held = read.data?.glance.data?.results ?? null;
  const recurring = read.data?.breakdown.data?.byDeployer.find((row) => row.deployer === "protocol")?.results ?? null;

  const windows = rollingYes(data?.points ?? []);
  const facts = yesFacts(windows);
  // Where the days start to count every market that leaves the list, when a window reaches it.
  const mixed = followedSince === null ? -1 : windows.findIndex((window) => window.at + DAY_MS > followedSince);
  const name = (window: YesWindow) => `30 days to ${formatUtcDay(window.at)}`;

  return (
    <Panel
      id="hip4-settled-yes-share"
      title="Share settled on Yes"
      suffix="30-day rolling"
      capture={{
        filename: "hip4-settled-share-on-yes",
        claim: facts?.latest.share != null ? `${pctText(facts.latest.share)} of the HIP-4 results of the ${name(facts.latest)} settled on Yes.` : undefined,
      }}
      figures={
        facts && (
          <Figures>
            <Figure label="Latest 30 days" value={pctText(facts.latest.share as number)} sub={`${formatCount(facts.latest.yes)} Yes of ${resultsText(facts.latest.results)}`} />
            <Figure label="Lowest" size="sm" value={pctText(facts.lowest.share as number)} sub={name(facts.lowest)} />
            <Figure label="Highest" size="sm" value={pctText(facts.highest.share as number)} sub={name(facts.highest)} />
          </Figures>
        )
      }
      legend={
        facts && (
          <Legend>
            <span>Yes over every result of the 30 days, the scale fitted to the line</span>
            {recurring !== null && held !== null && recurring > 0 && (
              <span>{`${formatCount(recurring)} of the ${formatCount(held)} results held are of the protocol's recurring price markets`}</span>
            )}
            {facts.under > 0 && <span>{`No point under ${MIN_WINDOW_RESULTS} results: ${formatCount(facts.under)} of ${formatCount(windows.length)} windows`}</span>}
            {facts.partial > 0 && <span>{`${formatCount(facts.partial)} windows hold a day not followed whole: results may be missing`}</span>}
            {followedSince !== null && mixed > 0 && <span>{`Every market counts from ${dayText(followedSince, readAt)}, only the recurring ones before`}</span>}
            <span>The last window holds the day of the read, still running</span>
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={240}
      emptyLabel={windows.length === 0 ? `The line starts once ${YES_WINDOW_DAYS} days are held` : `No 30 days with ${MIN_WINDOW_RESULTS} results or more`}
      {...state}
      status={data !== null && facts === null ? "empty" : state.status}
    >
      {facts && (
        <ChartFill height={200}>
          {(height) => (
            <LineChart
              label="Share of the results settled to Yes, 30-day rolling"
              height={height}
              scale="fit"
              gutter={40}
              values={windows.map((window) => window.share)}
              marks={monthMarks(windows)}
              formatValue={(value) => `${Math.round(value * 100)}%`}
              events={mixed > 0 ? [{ index: mixed, label: "all markets" }] : undefined}
              describe={(index) => {
                const window = windows[index];
                if (!window) return "";
                return window.share === null ? `${name(window)}: under ${MIN_WINDOW_RESULTS} results` : `${name(window)}: ${pctText(window.share)} Yes`;
              }}
              tip={(index) => (windows[index] ? windowTip(windows[index]) : null)}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
