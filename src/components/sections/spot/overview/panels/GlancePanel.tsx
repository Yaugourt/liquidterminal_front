"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Block, SpotFees, SpotGlance, SpotOverview } from "@/services/spot";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText } from "../../../hip3/shared/labels";
import { blockNote, unreadText } from "../../shared/reasons";
import type { SpotRead } from "../read";

/** The panel is that of `glance`; when only the fees are read, it is theirs. */
const pick = (answer: SpotOverview): Block<unknown> => (answer.glance.data ? answer.glance : answer.fees);
const EXPECTED = ["hyperliquid"] as const;

/** A part of a whole on the split bar of a cell, against the rest. */
const split = (part: number, whole: number) => [{ value: part, tone: "hip3" as const }, { value: Math.max(0, whole - part), tone: "muted" as const }];

function glanceCells(g: SpotGlance) {
  const idle = g.pairs.total - g.pairs.active;
  const noPair = g.tokens.total - g.tokens.withPair;
  const noShare = "There is no volume to take a share of";
  return [
    <RibbonCell
      key="volume"
      label="Volume"
      value={formatUsdFigure(g.volume24h)}
      split={g.largestPair ? split(g.largestPair.volume24h, g.volume24h) : undefined}
      lines={
        g.largestPair
          ? [
              { label: g.largestPair.name, value: formatUsdFigure(g.largestPair.volume24h) },
              { label: "Other pairs", value: formatUsdFigure(g.volume24h - g.largestPair.volume24h) },
            ]
          : []
      }
    />,
    <RibbonCell
      key="pairs"
      label="Active pairs"
      value={formatCount(g.pairs.active)}
      split={split(g.pairs.active, g.pairs.total)}
      lines={[
        { label: "No trade", value: formatCount(idle) },
        { label: "All pairs", value: formatCount(g.pairs.total) },
      ]}
    />,
    <RibbonCell
      key="tokens"
      label="Tokens"
      value={formatCount(g.tokens.total)}
      split={split(g.tokens.withPair, g.tokens.total)}
      lines={[
        { label: "With a pair", value: formatCount(g.tokens.withPair) },
        { label: "No pair", value: formatCount(noPair) },
      ]}
    />,
    <RibbonCell
      key="hype"
      label="HYPE share of volume"
      value={g.hype.share === null ? <NoData reason={noShare} /> : pctText(g.hype.share)}
      split={split(g.hype.volume24h, g.volume24h)}
      lines={[
        { label: "HYPE", value: formatUsdFigure(g.hype.volume24h) },
        { label: "Others", value: formatUsdFigure(g.volume24h - g.hype.volume24h) },
      ]}
    />,
    <RibbonCell
      key="top5"
      label="Top 5 tokens' share"
      value={g.top5.share === null ? <NoData reason={noShare} /> : pctText(g.top5.share)}
      split={split(g.top5.volume24h, g.volume24h)}
      lines={[
        { label: "Top 5", value: formatUsdFigure(g.top5.volume24h) },
        { label: "Others", value: formatUsdFigure(g.volume24h - g.top5.volume24h) },
      ]}
    />,
  ];
}

function feesCell(fees: SpotFees | null, reasons: readonly string[]) {
  const why = unreadText("Fees", reasons);
  const share = fees?.shareOfAllFees ?? null;
  return (
    <RibbonCell
      key="fees"
      label="Spot fees, 24h"
      value={fees ? formatUsdFigure(fees.spotUsd) : <NoData reason={why} />}
      split={share === null ? undefined : split(share, 1)}
      lines={[{ label: "Of all fees", value: share === null ? <NoData reason={fees ? "There are no fees to take a share of" : why} /> : pctText(share) }]}
    />
  );
}

/**
 * The spot market over 24 hours in one ribbon: volume, fees, pairs that traded, tokens, what HYPE and the five largest
 * tokens make of the volume. The fees come from their own block and their own window (written under the ribbon).
 */
export function GlancePanel({ read }: { read: SpotRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data;
  const glance = data?.glance.data ?? null;
  const fees = data?.fees.data ?? null;
  const source = data ? [...new Set([...data.glance.source, ...data.fees.source])] : [];

  const cells = glance ? glanceCells(glance) : [];
  // The fees sit next to the volume they are a part of.
  if (data) cells.splice(Math.min(1, cells.length), 0, feesCell(fees, data.fees.reasons));

  const claim = glance ? `Hyperliquid spot traded ${formatUsdFigure(glance.volume24h)} in 24 hours across ${formatCount(glance.pairs.active)} of ${formatCount(glance.pairs.total)} pairs.` : undefined;
  // What the ribbon could not hold is said under it: the figures of the market, or the fees.
  const note = !data ? null : data.fees.data ? blockNote(data.fees) : unreadText("Fees", data.fees.reasons);
  const legend = [
    ...(glance ? [{ label: "Shares are of spot volume" }] : []),
    ...(glance && glance.top5.tokens.length > 0 ? [{ label: `Top ${formatCount(glance.top5.tokens.length)}: ${glance.top5.tokens.map((token) => token.name).join(", ")}` }] : []),
    ...(fees ? [{ label: `Fees from ${formatReadTime(fees.from, "stamp")} to ${formatReadTime(fees.to, "stamp")}`, captureHide: true }] : []),
    ...(data && !glance ? [{ label: "The volume, pair and token figures are not read" }] : []),
    ...(note ? [{ label: note }] : []),
  ];

  return (
    <Panel
      id="spot-glance"
      title="Spot at a glance"
      suffix="24h"
      flush
      skeleton="kpis"
      skeletonSize={6}
      capture={{ filename: "spot-at-a-glance", claim }}
      legend={legend.length > 0 ? <Legend items={legend} className="!whitespace-normal" /> : undefined}
      {...state}
      source={source.length > 0 ? source : state.source}
    >
      {/* The rules between the cells stop short of the notes under them. */}
      <div className="pb-3">
        <Ribbon count={cells.length}>{cells}</Ribbon>
      </div>
    </Panel>
  );
}
