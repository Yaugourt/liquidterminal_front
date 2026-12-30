"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { MarketsResponse } from "@/services/perps";
import { pctText } from "../../../hip3/shared/labels";
import { TwoShareBars } from "../../../hip4/shared/TwoShareBars";
import { volumeSpread } from "../charts-model";
import { joinNames } from "../model";
import { useMarketsPanel, type MarketsRead } from "../useMarketsPanel";

const isEmpty = (data: MarketsResponse) => volumeSpread(data.rows) === null;

/** How much of the volume a few markets make: each bracket of 24 h volume, its part of the markets against its part of the volume. */
export function VolumeSharePanel({ read }: { read: MarketsRead }) {
  const state = useMarketsPanel(read, { readAt: (data) => data.readAt, isEmpty });
  const data = read.data;
  const spread = useMemo(() => (data ? volumeSpread(data.rows) : null), [data]);
  const byLabel = new Map(spread?.brackets.map((bracket) => [bracket.label, bracket]));

  return (
    <Panel
      id="perps-markets-volume-share"
      title="Volume concentration"
      suffix="24h"
      capture={{
        filename: "volume-concentration",
        claim: spread ? `${formatCount(spread.half)} of ${formatCount(spread.markets)} perpetual markets make half of the 24-hour volume.` : undefined,
      }}
      figures={
        spread && (
          <Figures>
            <Figure label="Half of the volume" value={formatCount(spread.half)} sub={spread.half === 1 ? "market" : "markets"} />
            <Figure label="Ten largest" size="sm" value={pctText(spread.tenShare)} sub="of the volume" />
            <Figure label="Markets" size="sm" value={formatCount(spread.markets)} sub={formatUsdFigure(spread.totalUsd)} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Share of the markets", tone: "muted" },
            { label: "Share of the 24h volume", tone: "hip3" },
            { label: "One scale, brackets of 24h volume of a market" },
            ...(spread && spread.missing > 0 ? [{ label: `${formatCount(spread.missing)} with no volume left out` }] : []),
          ]}
        />
      }
      skeletonSize={6}
      {...state}
    >
      {spread && (
        <TwoShareBars
          rows={spread.brackets.map((bracket) => ({ id: bracket.label, left: bracket.marketShare, right: bracket.volumeShare }))}
          caption="Share of the markets and of the 24 hour volume, by bracket of a market's volume"
          noun="24h volume"
          left={{ head: "Markets", of: "of the markets" }}
          right={{ head: "Volume", of: "of the volume" }}
          missing="No 24h volume"
          name={(id) => (
            <span tabIndex={0} className="focus-ring rounded-[2px]">
              {id}
            </span>
          )}
          tip={(id) => {
            const bracket = byLabel.get(id);
            return bracket ? (
              <>
                <TipTitle>{`${bracket.label} of 24h volume`}</TipTitle>
                <TipLine>
                  <TipFigure label="Markets" value={formatCount(bracket.markets)} />
                  <TipFigure label="Volume" value={formatUsdFigure(bracket.volumeUsd)} />
                </TipLine>
                {bracket.largest.length > 0 && (
                  <TipLine>
                    <TipFigure label="Largest" value={joinNames(bracket.largest)} />
                  </TipLine>
                )}
              </>
            ) : null;
          }}
        />
      )}
    </Panel>
  );
}
