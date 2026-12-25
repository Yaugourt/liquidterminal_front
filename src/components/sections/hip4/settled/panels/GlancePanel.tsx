"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Settled, Hip4SettledGlance } from "@/services/hip4";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { partOf } from "../../activity/model";
import { Dash } from "../../shared/cells";
import { hip4Door } from "../../shared/doors";
import { dayText, KIND_TEXT, resultsText, spanText, WHY } from "../labels";
import { coverageNotes } from "../model";
import type { Hip4SettledRead } from "../read";

const pick = (answer: Hip4Settled) => answer.glance;
const EXPECTED = ["hyperliquid", "hypedexer"] as const;

const share = (part: number, total: number) => {
  const value = partOf(part, total);
  return value === null ? undefined : pctText(value);
};

/** What the image of the ribbon says under its title. */
const claimOf = (g: Hip4SettledGlance) =>
  `${resultsText(g.results)} of HIP-4 outcomes held: ${formatCount(g.byKind.yes)} Yes, ${formatCount(g.byKind.no)} No, ${formatCount(g.byKind.fraction)} a fraction.`;

/**
 * The results held in four figures: how many and how their instant is known, how they settled, how long after closing,
 * and the last seven days. What the counts leave out is said once, in the legend.
 */
export function GlancePanel({ read }: { read: Hip4SettledRead }) {
  const phone = useIsPhone();
  // A phone's cell is too narrow for long labels beside a figure and its share.
  const word = (long: string, short: string) => (phone ? short : long);
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.glance ?? null;
  const g = block?.data ?? null;
  const readAt = block?.readAt ?? null;
  // A count over days the service did not follow whole says so; with none held and no day followed, it is not a zero.
  const week = read.data?.days.data?.points.slice(-7) ?? [];
  const missed = week.filter((point) => point.partial).length;

  return (
    <Panel
      id="hip4-settled-glance"
      title="Settled at a glance"
      suffix="results held"
      flush
      skeleton="kpis"
      skeletonSize={4}
      capture={{ filename: "hip4-settled-at-a-glance", claim: g ? claimOf(g) : undefined }}
      legend={<Legend items={[{ label: "A result is what Hyperliquid settled to, never a last price" }, ...(g ? coverageNotes(g, readAt).map((label) => ({ label })) : [])]} className="max-[760px]:whitespace-normal" />}
      door={hip4Door("Overview")}
      {...state}
    >
      {/* The rules between the cells stop short of the notes under them. */}
      {g && (
        <div className="pb-3">
          <Ribbon count={4}>
            <RibbonCell
              label="Results held"
              value={formatCount(g.results)}
              split={[
                { value: g.bySource.provider, tone: "hip3" },
                { value: g.bySource.detected, tone: "muted" },
              ]}
              lines={[
                { label: word("To the second", "Exact"), value: formatCount(g.bySource.provider), share: share(g.bySource.provider, g.results) },
                { label: "Detected", value: formatCount(g.bySource.detected), share: share(g.bySource.detected, g.results) },
              ]}
            />
            <RibbonCell
              label="Settled to Yes"
              value={formatCount(g.byKind.yes)}
              split={[
                { value: g.byKind.yes, tone: "hip3" },
                { value: g.byKind.no + g.byKind.fraction, tone: "muted" },
              ]}
              lines={[
                { label: KIND_TEXT.no, value: formatCount(g.byKind.no), share: share(g.byKind.no, g.results) },
                { label: KIND_TEXT.fraction, value: formatCount(g.byKind.fraction), share: share(g.byKind.fraction, g.results) },
              ]}
            />
            <RibbonCell
              label="Median delay"
              value={g.delay.medianMs === null ? <Dash why={WHY.noExactInstant} end={false} /> : spanText(g.delay.medianMs)}
              lines={[
                { label: "Results with one", value: formatCount(g.delay.of) },
                ...(g.delay.maxMs === null ? [] : [{ label: "Longest", value: spanText(g.delay.maxMs) }]),
              ]}
            />
            <RibbonCell
              label="Last 7 UTC days"
              value={g.last7d === 0 && missed > 0 && missed === week.length ? <Dash why={WHY.notFollowed} end={false} /> : formatCount(g.last7d)}
              lines={[
                ...(missed === 0 ? [] : [{ label: word("Not followed whole", "Not whole"), value: `${missed} of ${week.length} days` }]),
                ...(g.coverage.since === null ? [] : [{ label: "Oldest held", value: dayText(g.coverage.since, readAt) }]),
                ...(g.coverage.followedSince === null ? [] : [{ label: word("All followed since", "All since"), value: dayText(g.coverage.followedSince, readAt) }]),
              ]}
            />
          </Ribbon>
        </div>
      )}
    </Panel>
  );
}
