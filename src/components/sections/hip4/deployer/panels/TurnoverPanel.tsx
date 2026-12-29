"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { ArrowKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4DeployerPage } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { plural } from "../../deployers/labels";
import { CATEGORY_ORDER } from "../../markets/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { categoryText, collateralText, contractsText } from "../../shared/labels";
import { median, turnover, turnoverCeiling, type TurnoverPoint } from "../charts-model";
import type { Hip4DeployerPageRead } from "../read";

const pick = (page: Hip4DeployerPage) => page.markets;
const EXPECTED = ["hyperliquid"] as const;

const marketsText = (count: number) => plural(count, "market", "markets");

/** `0`, `<0.1`, `2.4`, `203`. */
function ratioText(value: number): string {
  if (value === 0) return "0";
  if (value < 0.1) return "<0.1";
  return value < 10 ? value.toFixed(1) : formatCount(Math.round(value));
}

/** The radius of a dot, and the height of a lane: taller when it is the only one, so its dots have room to part. */
const RADIUS = 3.5;
const LANE = 72;
const ONE_LANE = 112;

/**
 * The contracts each market traded in 24 h for each USDC it locks, one dot a market and one lane a category: which markets
 * turn over and which only hold collateral.
 */
export function TurnoverPanel({ read }: { read: Hip4DeployerPageRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const phone = useIsPhone();
  const data = read.data?.markets.data ?? null;
  const name = read.data ? deployerLabel(read.data.deployer) : "";
  const found = turnover(data?.rows ?? []);
  const { points } = found;
  const ceiling = turnoverCeiling(points.map((point) => point.ratio));
  const past = points.filter((point) => point.ratio > ceiling);
  const top = points.reduce<TurnoverPoint | null>((best, point) => (point.ratio > (best?.ratio ?? -1) ? point : best), null);
  const byId = new Map(points.map((point) => [point.id, point]));
  const bound = data !== null && data.total > data.rows.length;

  const lanes: DotLane[] = CATEGORY_ORDER.flatMap((category) => {
    const own = points.filter((point) => point.category === category);
    if (own.length === 0) return [];
    const mid = median(own.map((point) => point.ratio));
    return [
      {
        id: category,
        label: categoryText(category),
        sub: phone ? formatCount(own.length) : marketsText(own.length),
        points: own.map((point) => ({ id: point.id, value: point.ratio, tone: "accent" as const, radius: RADIUS })),
        mark: mid,
        value: mid === null ? "" : ratioText(mid),
      },
    ];
  });

  return (
    <Panel
      id="hip4-deployer-turnover"
      title="Contracts per USDC locked"
      suffix="24 h contracts over collateral, by market"
      capture={{ filename: "hip4-deployer-contracts-per-usdc", claim: top ? `${name} · contracts traded in 24 hours for each USDC locked, on ${marketsText(points.length)}.` : undefined }}
      legend={
        data && (
          <Legend>
            <span>One dot a market: its contracts of 24 h over the USDC locked in it now, our own method</span>
            {lanes.some((lane) => lane.mark !== null) && <TickKey>Median of a lane with 5 markets or more</TickKey>}
            {lanes.some((lane) => lane.mark !== null && lane.mark > ceiling) && <ArrowKey>Median past the scale</ArrowKey>}
            {past.length > 0 && top && <span>{`Open dots at the edge: ${marketsText(past.length)} past the scale, the largest at ${ratioText(top.ratio)}`}</span>}
            {found.empty > 0 && <span>{`Not drawn: ${marketsText(found.empty)} with no USDC locked`}</span>}
            {found.unread > 0 && <span>{`Not drawn: ${marketsText(found.unread)} not read`}</span>}
            {bound && <span>{`Only the ${formatCount(data.rows.length)} with the most contracts, of ${formatCount(data.total)}`}</span>}
          </Legend>
        )
      }
      skeleton="block"
      reserveHeight={200}
      {...state}
    >
      {lanes.length > 0 && (
        <DotRows
          label={`Contracts of 24 hours per USDC locked, one dot a market of ${name}`}
          lanes={lanes}
          domain={[0, ceiling]}
          formatTick={ratioText}
          labelWidth={phone ? 92 : 170}
          valueWidth={phone ? 44 : 60}
          valueHead="Median"
          laneHeight={lanes.length === 1 ? ONE_LANE : LANE}
          describe={(_, dot) => {
            const point = byId.get(dot.id);
            return point ? `${point.title}: ${ratioText(point.ratio)} contracts per USDC locked` : "";
          }}
          tip={(_, dot) => {
            const point = byId.get(dot.id);
            return point ? (
              <>
                <TipTitle>{point.title}</TipTitle>
                <TipLine>
                  <TipFigure label="Contracts, 24h" value={contractsText(point.contracts)} />
                  <TipFigure label="Collateral, USDC" value={collateralText(point.collateral)} />
                </TipLine>
                <TipLine>
                  <TipFigure label="Contracts per USDC" value={ratioText(point.ratio)} />
                </TipLine>
              </>
            ) : null;
          }}
        />
      )}
    </Panel>
  );
}
