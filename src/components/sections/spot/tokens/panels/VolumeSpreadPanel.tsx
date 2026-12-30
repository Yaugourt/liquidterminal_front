"use client";

import { memo, useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotTokensAnswer } from "@/services/spot";
import { TwoShareBars } from "../../../hip4/shared/TwoShareBars";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { shareText, volumeText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { volumeSpread } from "../charts-model";
import type { SpotTokensRead } from "../read";

const pick = (answer: SpotTokensAnswer) => answer.tokens;
const EXPECTED = ["hyperliquid"] as const;

/** How many tokens still trade, and how much: each bracket of 24 hour volume, its part of the tokens against its part of the volume. */
export const VolumeSpreadPanel = memo(function VolumeSpreadPanel({ read }: { read: SpotTokensRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => volumeSpread(data.rows) === null });
  const block = read.data?.tokens ?? null;
  const data = block?.data ?? null;
  const spread = useMemo(() => (data ? volumeSpread(data.rows) : null), [data]);
  const byLabel = new Map(spread?.classes.map((entry) => [entry.label, entry]));
  const note = block ? blockNote(block) : null;

  return (
    <Panel
      id="spot-tokens-volume-spread"
      title="Tokens by 24h volume"
      suffix="base tokens"
      capture={{
        filename: "spot-tokens-by-volume",
        claim: spread ? `${formatCount(spread.traded)} of ${formatCount(spread.tokens)} spot base tokens traded in 24 hours; ${formatCount(spread.half)} made half of the volume.` : undefined,
      }}
      figures={
        spread && (
          <Figures>
            {/* The count of tokens that traded is in the ribbon above: not said twice. */}
            <Figure label="Half of the volume" value={formatCount(spread.half)} sub={spread.half === 1 ? "token" : "tokens"} />
            <Figure label="Ten largest" size="sm" value={shareText(spread.tenShare)} sub="of the volume" />
          </Figures>
        )
      }
      legend={
        spread && (
          <Legend
            className="!whitespace-normal"
            items={[
              { label: "Share of the tokens", tone: "muted" },
              { label: "Share of the 24h volume", tone: "hip3" },
              { label: "One scale, by the 24h volume of a token" },
              ...(spread.unknown > 0 ? [{ label: `${formatCount(spread.unknown)} with no volume figure left out` }] : []),
              ...(note ? [{ label: note }] : []),
            ]}
          />
        )
      }
      skeletonSize={7}
      emptyLabel="No volume in 24h"
      {...state}
    >
      {spread && (
        <TwoShareBars
          rows={spread.classes.map((entry) => ({ id: entry.label, left: entry.tokenShare, right: entry.volumeShare }))}
          caption="Share of the base tokens and of the 24 hour volume, by the volume of a token"
          noun="24h volume"
          left={{ head: "Tokens", of: "of the tokens" }}
          right={{ head: "Volume", of: "of the volume" }}
          missing="No 24h volume"
          name={(id) => (
            <span tabIndex={0} className="focus-ring flex items-baseline gap-2 rounded-[2px]">
              {id}
              {!phone && <span className="mono text-[12px] text-text-secondary">{formatCount(byLabel.get(id)?.tokens ?? 0)}</span>}
            </span>
          )}
          tip={(id) => {
            const entry = byLabel.get(id);
            return entry ? (
              <>
                <TipTitle>{entry.label}</TipTitle>
                <TipLine>
                  <TipFigure label="Tokens" value={formatCount(entry.tokens)} />
                  <TipFigure label="Volume, 24h" value={volumeText(entry.volume)} />
                </TipLine>
                {entry.largest.length > 0 && (
                  <TipLine>
                    <TipFigure label="Largest" value={entry.largest.join(", ")} />
                  </TipLine>
                )}
              </>
            ) : null;
          }}
        />
      )}
    </Panel>
  );
});
