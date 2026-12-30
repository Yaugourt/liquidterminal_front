"use client";

import { useMemo } from "react";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatFundingYearPercent, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3DexPage } from "@/services/hip3";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { categoryLabel } from "../../../perpetuals/shared/labels";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { signedBpText } from "../../shared/labels";
import { marketLanes, type DotMeasure, type MarketLanes } from "../charts-model";
import type { Hip3DexPageRead } from "../read";

const pick = (answer: Hip3DexPage) => answer.markets;
const EXPECTED = ["hyperliquid"] as const;

const signed = (value: number) => `${value > 0 ? "+" : ""}${Number(value.toFixed(2))}`;

interface Words {
  id: string;
  title: string;
  suffix: string;
  /** What a value is, in the tip and for a screen reader. */
  name: string;
  value: (value: number) => string;
  tick: (value: number) => string;
  meaning: string;
  missing: string;
  figures: (view: MarketLanes) => Array<{ label: string; value: string; sub: string }>;
  claim: (dex: string, view: MarketLanes) => string;
}

const WORDS: Record<DotMeasure, Words> = {
  gapBp: {
    id: "hip3-dex-gap-markets",
    title: "Oracle gap, every market",
    suffix: "bp",
    name: "Gap",
    value: (value) => `${signedBpText(value)} bp`,
    tick: (value) => (value === 0 ? "0" : signed(value)),
    meaning: "Mark against oracle at the read; above the oracle is positive",
    missing: "without both prices",
    figures: (view) => [
      { label: "Above the oracle", value: formatCount(view.above), sub: `of ${formatCount(view.drawn)} live markets` },
      { label: "Below it", value: formatCount(view.below), sub: `of ${formatCount(view.drawn)} live markets` },
      { label: "Widest", value: `${signedBpText(view.widest.value)} bp`, sub: view.widest.name },
    ],
    claim: (dex, view) => `On ${dex}, ${formatCount(view.above)} of ${formatCount(view.drawn)} live markets have a mark above the oracle and ${formatCount(view.below)} below.`,
  },
  fundingYr: {
    id: "hip3-dex-funding-markets",
    title: "Funding, every market",
    suffix: "annualized",
    name: "Funding a year",
    value: (value) => formatFundingYearPercent(value),
    tick: (value) => (value === 0 ? "0%" : `${signed(value)}%`),
    meaning: "Rate at the read, over a year; above zero longs pay shorts",
    missing: "without a rate",
    figures: (view) => [
      { label: "Longs pay", value: formatCount(view.above), sub: `of ${formatCount(view.drawn)} live markets` },
      { label: "Shorts pay", value: formatCount(view.below), sub: `of ${formatCount(view.drawn)} live markets` },
      { label: "Median", value: formatFundingYearPercent(view.median), sub: "a year" },
    ],
    claim: (dex, view) => `On ${dex}, longs pay funding on ${formatCount(view.above)} of ${formatCount(view.drawn)} live markets and shorts on ${formatCount(view.below)}.`,
  },
};

/**
 * One figure of every live market as a dot, a lane a category, on a scale around zero: is it the whole DEX or a few
 * markets? The scale holds nine markets in ten and the rest sit on its edges, counted. The page draws it from
 * `MIN_LIVE_MARKETS` live markets, from the market rows it already holds.
 */
function MarketDotsPanel({ read, dex, measure }: { read: Hip3DexPageRead; dex: string; measure: DotMeasure }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const rows = read.data?.markets.data?.rows;
  const view = useMemo(() => (rows ? marketLanes(rows, measure) : null), [rows, measure]);
  const stale = measure === "gapBp" ? (read.data?.oracle.data?.staleRows ?? 0) : 0;
  const words = WORDS[measure];
  if (!view) return null;

  const lanes: DotLane[] = view.lanes.map((lane) => ({
    id: lane.category,
    label: categoryLabel(lane.category),
    sub: formatCount(lane.points.length),
    points: lane.points.map((point) => ({ id: point.id, value: point.value, tone: "accent" as const, radius: 3 })),
    mark: lane.median,
    value: words.value(lane.median).replace(" bp", ""),
  }));
  const dotOf = (lane: DotLane, id: string) => view.lanes.find((entry) => entry.category === lane.id)?.points.find((point) => point.id === id);

  return (
    <Panel
      id={words.id}
      title={words.title}
      suffix={words.suffix}
      capture={{ filename: `${words.id}-${dex}`, claim: words.claim(dex, view) }}
      figures={
        <Figures>
          {words.figures(view).map((figure, index) => (
            <Figure key={figure.label} size={index === 0 ? undefined : "sm"} label={figure.label} value={figure.value} sub={figure.sub} />
          ))}
        </Figures>
      }
      legend={
        <>
          <DotKey tone="accent">A live market</DotKey>
          <TickKey>Median of the category</TickKey>
          {view.past > 0 && <DotKey tone="accent" open>{`${formatCount(view.past)} past the scale, held at the edge`}</DotKey>}
          <Legend
            items={[
              { label: words.meaning },
              ...(view.missing > 0 ? [{ label: `${formatCount(view.missing)} live ${words.missing}, not drawn` }] : []),
              ...(stale > 0 ? [{ label: `${formatCount(stale)} of the rows come from the provider's last tour` }] : []),
            ]}
          />
        </>
      }
      skeleton="block"
      reserveHeight={260}
      {...state}
    >
      <DotRows
        lanes={lanes}
        domain={view.domain}
        reference={0}
        formatTick={words.tick}
        labelWidth={phone ? 104 : 124}
        valueWidth={phone ? 52 : 64}
        valueHead="Median"
        laneHeight={40}
        label={`${words.name} of ${view.drawn} live markets of ${dex}, by category`}
        describe={(lane, point) => `${dotOf(lane, point.id)?.name ?? ""}, ${lane.label}: ${words.value(point.value)}`}
        tip={(lane, point) => {
          const dot = dotOf(lane, point.id);
          if (!dot) return null;
          return (
            <>
              <TipTitle>{`${dot.name}, ${lane.label}`}</TipTitle>
              <TipLine>
                <TipFigure label={words.name} value={words.value(dot.value)} />
              </TipLine>
              <TipLine>
                {dot.volumeUsd !== null && <TipFigure label="Volume 24h" value={formatUsdFigure(dot.volumeUsd)} />}
                {dot.oiUsd !== null && <TipFigure label="Open interest" value={formatUsdFigure(dot.oiUsd)} />}
              </TipLine>
            </>
          );
        }}
      />
    </Panel>
  );
}

export const GapDotsPanel = ({ read, dex }: { read: Hip3DexPageRead; dex: string }) => <MarketDotsPanel read={read} dex={dex} measure="gapBp" />;
export const FundingDotsPanel = ({ read, dex }: { read: Hip3DexPageRead; dex: string }) => <MarketDotsPanel read={read} dex={dex} measure="fundingYr" />;
