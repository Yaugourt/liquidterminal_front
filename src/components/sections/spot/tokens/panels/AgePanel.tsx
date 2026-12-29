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
import { shareText, volumeText } from "../../shared/labels";
import { Swatch } from "../../shared/marks";
import { blockNote } from "../../shared/reasons";
import { ageShares, agesDrawable, type AgeClass, type AgeFacts } from "../charts-model";
import type { SpotTokensRead } from "../read";

const pick = (answer: SpotTokensAnswer) => answer.tokens;
const EXPECTED = ["hyperliquid"] as const;
const HEIGHT = 220;
const CHART_IMAGE = 190;

const tokensText = (count: number) => `${formatCount(count)} ${count === 1 ? "token" : "tokens"}`;
const axisShare = (share: number) => `${Math.round(share * 100)}%`;

function ageTip(entry: AgeClass) {
  return (
    <>
      <TipTitle>{entry.long}</TipTitle>
      <TipLine>
        <TipFigure label="Share, 24h" value={entry.share === null ? "–" : shareText(entry.share)} />
        <TipFigure label="Volume" value={volumeText(entry.volume)} />
      </TipLine>
      <TipLine>
        <TipFigure label="Traded" value={`${formatCount(entry.traded)} of ${tokensText(entry.tokens)}`} />
      </TipLine>
      {entry.largest && entry.volume > 0 && (
        <TipLine>
          <TipFigure label={`Largest, ${entry.largest.name}`} value={`${shareText(entry.largest.volume / entry.volume)} of this age`} />
        </TipLine>
      )}
    </>
  );
}

/** The share of the volume on tokens at least a year old, and on those under 90 days. */
function figures(facts: AgeFacts) {
  const sum = (keep: (entry: AgeClass) => boolean) => facts.classes.filter(keep).reduce((total, entry) => total + (entry.share ?? 0), 0);
  return (
    <Figures>
      <Figure label="A year old or more" value={shareText(sum((entry) => entry.minDays >= 365))} sub="of 24h volume" />
      <Figure label="Under 90 days" size="sm" value={shareText(sum((entry) => entry.maxDays !== null && entry.maxDays <= 90))} sub="of 24h volume" />
    </Figures>
  );
}

/** The 24 hour volume by the age of the token, the largest token of each age apart: old or new, and many or one? */
export const AgePanel = memo(function AgePanel({ read }: { read: SpotTokensRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.every((row) => !((row.volume24h ?? 0) > 0)) });
  const block = read.data?.tokens ?? null;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? read.data?.asOf ?? 0;
  const facts = useMemo(() => (data ? ageShares(data.rows, readAt) : null), [data, readAt]);
  const note = block ? blockNote(block) : null;
  const drawable = facts !== null && agesDrawable(facts);
  const old = facts?.classes.filter((entry) => entry.minDays >= 365).reduce((total, entry) => total + (entry.share ?? 0), 0);
  const claim = drawable && old !== undefined ? `Tokens deployed a year ago or more made ${shareText(old)} of the Hyperliquid spot volume over 24 hours.` : undefined;

  return (
    <Panel
      id="spot-tokens-age"
      title="Volume by token age"
      suffix="24h"
      capture={{ filename: "spot-volume-by-token-age", claim }}
      figures={facts && drawable ? figures(facts) : undefined}
      legend={
        facts && (
          <Legend className="!whitespace-normal">
            <Swatch className="bg-series-1" label="Largest token of the age" />
            <Swatch className="bg-series-5" label="Its other tokens" />
            <span>Age: time since the deploy, at the read</span>
            {facts.undatedVolume > 0 && <span>{`Not in a bar, no deploy date: ${shareText(facts.undatedVolume / facts.volume)} of the volume`}</span>}
            {note && <span>{note}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={HEIGHT}
      emptyLabel="No volume in 24h"
      {...state}
    >
      {facts &&
        (drawable ? (
          <FillHeight min={HEIGHT} image={CHART_IMAGE}>
            {(height) => (
              <Bars
                label="Share of the 24 hour spot volume by the age of the token"
                bars={facts.classes.map((entry) => ({
                  key: entry.short,
                  value: entry.share ?? 0,
                  parts: [
                    { value: (entry.largest?.volume ?? 0) / facts.volume, className: "fill-series-1" },
                    { value: (entry.volume - (entry.largest?.volume ?? 0)) / facts.volume, className: "fill-series-5" },
                  ],
                }))}
                axisText={axisShare}
                valueText={shareText}
                slotText={(index) => facts.classes[index]?.short ?? ""}
                tip={(index) => (facts.classes[index] ? ageTip(facts.classes[index]) : null)}
                from="start"
                height={height}
              />
            )}
          </FillHeight>
        ) : (
          <p className="text-[13px] leading-5 text-text-secondary">{`Too little volume with a deploy date to compare ages: ${tokensText(facts.traded)} with a date traded.`}</p>
        ))}
    </Panel>
  );
});
