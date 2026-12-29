"use client";

import { useMemo, type ReactNode } from "react";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { unavailableBlock, type Hip3Dexs, type Hip3DexsLiveMarkets } from "@/services/hip3";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { pctText, signedBpText } from "../../shared/labels";
import { gapLanes, volumeLanes, type LiveLane } from "../charts-model";
import type { Hip3DexsRead } from "../read";

const pick = (answer: Hip3Dexs) => answer.liveMarkets ?? unavailableBlock<Hip3DexsLiveMarkets>("NOT_SERVED");
const EXPECTED = ["hyperliquid"] as const;
/** The height of a lane, and of what the drawing adds above and under the lanes. */
const LANE = 48;
const FRAME = 44;

const signed = (value: number) => `${value > 0 ? "+" : ""}${Number(value.toFixed(2))}`;
const gapText = (value: number) => `${signedBpText(value)} bp`;
const heightOf = (lanes: readonly unknown[]) => FRAME + lanes.length * LANE;

interface LanesProps {
  lanes: readonly LiveLane[];
  /** Where a value goes on the scale: the value itself, or its logarithm. */
  place: (value: number) => number;
  domain: [number, number];
  formatTick: (value: number) => string;
  reference?: number;
  text: (value: number) => string;
  /** The value of a lane at the right of it. */
  short: (value: number) => string;
  /** What a value is, in the tip and for a screen reader. */
  name: string;
  /** The tip also gives the market's volume (not where the dot is the volume). */
  withVolume?: boolean;
  label: string;
}

/** The dots of a chart with one lane a DEX; the lanes take the height the panel gives them. */
function DexLanes({ lanes, place, domain, formatTick, reference, text, short, name, withVolume = false, label }: LanesProps) {
  const phone = useIsPhone();
  const rows: DotLane[] = lanes.map((lane) => ({
    id: lane.dex,
    label: lane.dex,
    sub: formatCount(lane.points.length),
    points: lane.points.map((point) => ({ id: point.id, value: place(point.value), tone: "accent" as const, radius: 3 })),
    mark: place(lane.median),
    value: short(lane.median),
  }));
  const dotOf = (lane: DotLane, id: string) => lanes.find((entry) => entry.dex === lane.id)?.points.find((point) => point.id === id);

  return (
    <ChartFill height={heightOf(lanes)}>
      {(height) => (
        <DotRows
          lanes={rows}
          domain={domain}
          reference={reference}
          formatTick={formatTick}
          // Narrow columns on a phone: the scale keeps more than one mark from 192 px of plot.
          labelWidth={phone ? 60 : 96}
          valueWidth={phone ? 48 : 72}
          valueHead="Median"
          laneHeight={Math.max(LANE, Math.floor((height - FRAME) / Math.max(1, lanes.length)))}
          label={label}
          describe={(lane, point) => {
            const dot = dotOf(lane, point.id);
            return dot ? `${dot.id}: ${text(dot.value)}` : "";
          }}
          tip={(lane, point) => {
            const dot = dotOf(lane, point.id);
            if (!dot) return null;
            return (
              <>
                <TipTitle>{dot.id}</TipTitle>
                <TipLine>
                  <TipFigure label={name} value={text(dot.value)} />
                </TipLine>
                <TipLine>
                  {withVolume && dot.volumeUsd !== null && <TipFigure label="Volume 24h" value={formatUsdFigure(dot.volumeUsd)} />}
                  {dot.oiUsd !== null && <TipFigure label="Open interest" value={formatUsdFigure(dot.oiUsd)} />}
                </TipLine>
              </>
            );
          }}
        />
      )}
    </ChartFill>
  );
}

/** A panel of dots by DEX: the column the chart can grow in. */
const Column = ({ children }: { children: ReactNode }) => <div className="flex min-h-0 flex-1 flex-col">{children}</div>;

/**
 * Is a gap to the oracle a few markets' or a whole DEX's? Every live market as a dot, a lane a DEX, on a scale around
 * zero that holds nine markets in ten; the rest sit on its edges and are counted.
 */
export function GapByDexPanel({ read }: { read: Hip3DexsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const dexes = read.data?.liveMarkets?.data?.dexes;
  const view = useMemo(() => (dexes ? gapLanes(dexes) : null), [dexes]);
  if (!view) return null;

  return (
    <Panel
      id="hip3-gap-by-dex"
      title="Oracle gap by DEX"
      suffix="every live market, bp"
      capture={{ filename: "hip3-oracle-gap-by-dex", claim: `${formatCount(view.above)} of ${formatCount(view.drawn)} live HIP-3 markets have a mark above the oracle and ${formatCount(view.below)} below.` }}
      figures={
        <Figures>
          <Figure label="Above the oracle" value={formatCount(view.above)} sub={`of ${formatCount(view.drawn)} live markets`} />
          <Figure size="sm" label="Below it" value={formatCount(view.below)} sub={`of ${formatCount(view.drawn)} live markets`} />
          <Figure size="sm" label="Widest" value={gapText(view.widest.value)} sub={view.widest.id} />
        </Figures>
      }
      legend={
        <>
          <DotKey tone="accent">A live market</DotKey>
          <TickKey>Median of the DEX</TickKey>
          {view.past > 0 && <DotKey tone="accent" open>{`${formatCount(view.past)} past the scale, held at the edge`}</DotKey>}
          <Legend
            items={[
              { label: "Mark against oracle at the read; above the oracle is positive" },
              { label: `Scale: ${signed(view.domain[0])} to ${signed(view.domain[1])} bp` },
              ...(view.missing > 0 ? [{ label: `${formatCount(view.missing)} live without both prices, not drawn` }] : []),
              { label: "A halted DEX has no live market" },
            ]}
          />
        </>
      }
      skeleton="block"
      reserveHeight={heightOf(view.lanes)}
      {...state}
    >
      <Column>
        <DexLanes lanes={view.lanes} place={(value) => value} domain={view.domain} reference={0} formatTick={(value) => (value === 0 ? "0" : signed(value))} text={gapText} short={signedBpText} name="Gap" withVolume label={`Oracle gap of ${view.drawn} live HIP-3 markets, by DEX`} />
      </Column>
    </Panel>
  );
}

/**
 * Does a DEX live on one market or on many? The rolling 24 h volume of every live market as a dot, a lane a DEX, on a
 * log scale: the markets of one DEX are six powers of ten apart.
 */
export function VolumeByMarketPanel({ read }: { read: Hip3DexsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const dexes = read.data?.liveMarkets?.data?.dexes;
  const view = useMemo(() => (dexes ? volumeLanes(dexes) : null), [dexes]);
  if (!view) return null;

  const [first] = view.largest;

  return (
    <Panel
      id="hip3-volume-by-market"
      title="Volume by market"
      suffix="24h, log scale"
      capture={{ filename: "hip3-volume-by-market", claim: first ? `On ${first.dex}, the largest market makes ${pctText(first.share)} of the 24h volume.` : undefined }}
      figures={
        <Figures>
          {view.largest.slice(0, 4).map((entry) => (
            <Figure key={entry.dex} size="sm" label={`${entry.dex} largest`} value={pctText(entry.share)} sub={entry.market} />
          ))}
        </Figures>
      }
      legend={
        <>
          <DotKey tone="accent">A live market</DotKey>
          <TickKey>Median of the DEX</TickKey>
          <Legend
            items={[
              { label: "Rolling 24h volume at the read, dollars" },
              { label: "Log scale: each power of ten takes the same room" },
              { label: "Figures: the share of the DEX's volume in its largest market" },
              ...(view.noVolume > 0 ? [{ label: `${formatCount(view.noVolume)} live with no volume, not placed` }] : []),
              ...(view.unread > 0 ? [{ label: `${formatCount(view.unread)} live without a volume figure, not drawn` }] : []),
            ]}
          />
        </>
      }
      skeleton="block"
      reserveHeight={heightOf(view.lanes)}
      {...state}
    >
      <Column>
        <DexLanes
          lanes={view.lanes}
          place={(value) => Math.log10(value) - view.base}
          domain={[0, view.decades]}
          formatTick={(tick) => formatUsdAxis(10 ** (tick + view.base))}
          text={formatUsdFigure}
          short={formatUsdFigure}
          name="Volume 24h"
          label={`24h volume of ${view.drawn} live HIP-3 markets on a log scale, by DEX`}
        />
      </Column>
    </Panel>
  );
}
