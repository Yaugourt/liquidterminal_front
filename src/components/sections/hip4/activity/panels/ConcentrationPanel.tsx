"use client";

import { useMemo } from "react";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { LineChart } from "@/components/socle/charts/LineChart";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4Activity, Hip4ActivityMostTraded } from "@/services/hip4";
import { pctText } from "../../../hip3/shared/labels";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { concentration, MIN_POINTS, ranksToHold, type RankPoint } from "../charts-model";
import type { Hip4ActivityRead } from "../read";

const pick = (answer: Hip4Activity) => answer.mostTraded;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: Hip4ActivityMostTraded) => data.rows.length === 0;

/** A mark at the first rank, then every fifth one. */
const rankMarks = (points: readonly RankPoint[]) => points.flatMap((point, index) => (point.rank === 1 || point.rank % 5 === 0 ? [{ index, label: String(point.rank) }] : []));

/** How many markets make half of the contracts? The cumulative share of the most traded ones, in their order. */
export function ConcentrationPanel({ read }: { read: Hip4ActivityRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const rows = read.data?.mostTraded.data?.rows ?? null;
  const points = useMemo(() => (rows ? concentration(rows) : []), [rows]);
  const enough = points.length >= MIN_POINTS;
  const covered = state.status === "loading" || state.status === "error";
  const status = covered || rows === null || enough ? state.status : "empty";
  const traded = read.data?.where.data?.marketsTraded ?? null;
  const last = enough ? points[points.length - 1] : null;
  const half = ranksToHold(points, 0.5);
  const words = (point: RankPoint) => `First ${formatCount(point.rank)} ${point.rank === 1 ? "market" : "markets"}: ${pctText(point.cumulative)} of the contracts`;

  return (
    <Panel
      id="hip4-activity-concentration"
      title="Concentration of the traded markets"
      suffix="contracts, 24h"
      capture={{ filename: "hip4-activity-concentration", claim: last && half !== null ? `The ${formatCount(half)} most traded HIP-4 markets hold half of the contracts of the last 24 hours.` : undefined }}
      legend={
        <Legend
          items={[
            { label: "Share of all contracts held by the first N markets, by rank" },
            ...(last ? [{ label: `Stops at market ${formatCount(last.rank)}, the last one read (${pctText(last.cumulative)})${traded !== null && traded > last.rank ? `: ${formatCount(traded - last.rank)} more traded` : ""}` }] : []),
          ]}
        />
      }
      emptyLabel={rows && rows.length > 0 && points.length === 0 ? "The shares are not read" : `Fewer than ${MIN_POINTS} markets traded`}
      skeleton="block"
      reserveHeight={220}
      {...state}
      status={status}
    >
      {enough && (
        <ChartFill height={220}>
          {(height) => (
            <LineChart
              height={height}
              label={`Cumulative share of the contracts by rank of the market, ranks 1 to ${points.length}`}
              values={points.map((point) => point.cumulative)}
              marks={rankMarks(points)}
              formatValue={(value) => `${Math.round(value * 100)}%`}
              gutter={44}
              describe={(index) => `${words(points[index])}. Rank ${points[index].rank}: ${points[index].title}`}
              tip={(index) => {
                const point = points[index];
                return (
                  <>
                    <TipTitle>{words(point)}</TipTitle>
                    {/* A title is third-party data: on its own line, never inside a sentence of ours. */}
                    <TipLine>{point.title}</TipLine>
                    {point.share !== null && (
                      <TipLine>
                        <TipFigure label={`Rank ${point.rank} alone`} value={pctText(point.share)} />
                      </TipLine>
                    )}
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
