"use client";

import { memo, useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotTokensAnswer } from "@/services/spot";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { FillHeight } from "../../shared/FillHeight";
import { Swatch } from "../../shared/marks";
import { blockNote } from "../../shared/reasons";
import { vintages, vintagesDrawable, type Vintage, type VintageFacts } from "../charts-model";
import type { SpotTokensRead } from "../read";

const pick = (answer: SpotTokensAnswer) => answer.tokens;
const EXPECTED = ["hyperliquid"] as const;
const HEIGHT = 220;
const CHART_IMAGE = 190;

/** The parts of a bar, the bottom one first; `bar` for the drawing, `key` for the legend. */
const PARTS = [
  { state: "traded", bar: "fill-series-1", key: "bg-series-1", label: "Traded in 24h" },
  { state: "quiet", bar: "fill-series-5", key: "bg-series-5", label: "In a pair, no trade" },
  { state: "noPair", bar: "fill-series-5/40", key: "bg-series-5/40", label: "In no pair" },
  { state: "unknown", bar: "fill-series-4", key: "bg-series-4", label: "No volume figure" },
] as const;

/** `Q2 24`, the word under a bar. */
const shortQuarter = (start: number) => `Q${Math.floor(new Date(start).getUTCMonth() / 3) + 1} ${String(new Date(start).getUTCFullYear()).slice(2)}`;
const longQuarter = (start: number) => `Q${Math.floor(new Date(start).getUTCMonth() / 3) + 1} ${new Date(start).getUTCFullYear()}`;
const tokensText = (count: number) => `${formatCount(count)} ${count === 1 ? "token" : "tokens"}`;

function quarterTip(entry: Vintage) {
  return (
    <>
      <TipTitle>{`Deployed ${longQuarter(entry.quarter)}${entry.partial ? ", still running" : ""}`}</TipTitle>
      <TipLine>
        <TipFigure label="Deployed" value={formatCount(entry.total)} />
        <TipFigure label="Traded in 24h" value={formatCount(entry.traded)} />
      </TipLine>
      <TipLine>
        <TipFigure label="Paired, no trade" value={formatCount(entry.quiet)} />
        <TipFigure label="In no pair" value={formatCount(entry.noPair)} />
      </TipLine>
      {entry.unknown > 0 && (
        <TipLine>
          <TipFigure label="No volume figure" value={formatCount(entry.unknown)} />
        </TipLine>
      )}
    </>
  );
}

function figures(facts: VintageFacts) {
  const whole = facts.quarters.filter((entry) => !entry.partial);
  const last = whole[whole.length - 1];
  return (
    <Figures>
      <Figure label="Traded in 24h" value={formatCount(facts.traded)} sub={`of ${tokensText(facts.dated)} with a date`} />
      {last && <Figure label={`Deployed ${shortQuarter(last.quarter)}`} size="sm" value={formatCount(last.traded)} sub={`of ${formatCount(last.total)} still trade`} />}
    </Figures>
  );
}

/** The listed tokens by the quarter of their deploy, split by what they did in the last 24 hours: which still trade? */
export const VintagesPanel = memo(function VintagesPanel({ read }: { read: SpotTokensRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.every((row) => row.deployedAt === null) });
  const block = read.data?.tokens ?? null;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? read.data?.asOf ?? 0;
  const facts = useMemo(() => (data ? vintages(data.rows, readAt) : null), [data, readAt]);
  const note = block ? blockNote(block) : null;
  const drawable = facts !== null && vintagesDrawable(facts);
  const claim =
    facts && drawable ? `${formatCount(facts.traded)} of the ${formatCount(facts.dated)} Hyperliquid spot tokens with a deploy date traded in the last 24 hours.` : undefined;
  const has = (key: "unknown") => facts !== null && facts.quarters.some((entry) => entry[key] > 0);

  return (
    <Panel
      id="spot-tokens-vintages"
      title="Deploy vintages"
      suffix="by quarter"
      capture={{ filename: "spot-deploy-vintages", claim }}
      figures={facts && drawable ? figures(facts) : undefined}
      legend={
        facts && (
          <Legend className="!whitespace-normal">
            {PARTS.filter((part) => part.state !== "unknown" || has("unknown")).map((part) => (
              <Swatch key={part.state} className={part.key} label={part.label} />
            ))}
            <span>Traded: 24h volume above zero on a pair it is the base of</span>
            <span>Quarter of the deploy, UTC. Hatched: still running</span>
            {facts.undated > 0 && <span>{`Left out, no deploy date: ${tokensText(facts.undated)}`}</span>}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      emptyLabel="No deploy date read"
      {...state}
    >
      {facts &&
        (drawable ? (
          <FillHeight min={HEIGHT} image={CHART_IMAGE}>
            {(height) => (
              <Bars
                label="Spot tokens deployed per quarter, by what they did in the last 24 hours"
                bars={facts.quarters.map((entry) => ({
                  key: String(entry.quarter),
                  value: entry.total,
                  partial: entry.partial,
                  parts: PARTS.map((part) => ({ value: entry[part.state], className: part.bar })),
                }))}
                axisText={formatCount}
                valueText={formatCount}
                whole
                slotText={(index) => shortQuarter(facts.quarters[index]?.quarter ?? 0)}
                tip={(index) => (facts.quarters[index] ? quarterTip(facts.quarters[index]) : null)}
                from="end"
                height={height}
              />
            )}
          </FillHeight>
        ) : (
          <p className="text-[13px] leading-5 text-text-secondary">{`Too few tokens with a deploy date to compare quarters: ${formatCount(facts.dated)} of ${formatCount(facts.dated + facts.undated)}.`}</p>
        ))}
    </Panel>
  );
});
