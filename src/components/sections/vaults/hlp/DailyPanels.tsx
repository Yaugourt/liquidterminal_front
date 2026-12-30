"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import type { PanelStatus } from "@/components/socle/panel-state";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { VaultsBlock } from "@/services/vaults";
import type { HlpDaily } from "@/services/vaults/hlp-daily";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { TimeLines } from "../../perpetuals/shared/checkup/TimeLines";
import type { ReadState } from "../../perpetuals/shared/read";
import { countText, DAY_MS, dayText, plural, returnText, signedUsdText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import { changeLines, DAILY_EMPTY, daySpanText, resultDots, storedText } from "./daily";
import { DayDots } from "./DayDots";

/** What a panel takes from its block. A block that says why it holds nothing is empty and gives that reason; it is not a failed read. */
export function stateOf(read: ReadState<HlpDaily>, block: VaultsBlock<unknown> | undefined): { status: PanelStatus; readAt: number | null; emptyLabel?: string; onRetry: () => void } {
  const onRetry = read.refetch;
  if (!block) return { status: read.hasError && !read.isLoading ? "error" : "loading", readAt: null, onRetry };
  const emptyLabel = block.status === "unavailable" ? DAILY_EMPTY[block.reasons[0]] : undefined;
  if (block.status === "unavailable") return { status: emptyLabel ? "empty" : "error", readAt: null, emptyLabel, onRetry };
  return { status: block.status === "stale" || read.isStale ? "stale" : block.status === "partial" ? "partial" : "ready", readAt: block.readAt, onRetry };
}

/** The line a folded panel shows on a phone. */
export const dailySummary = (block: VaultsBlock<unknown> | undefined, words: string): string => (block?.status === "unavailable" ? (DAILY_EMPTY[block.reasons[0]] ?? "Not read") : words);

/** Does HLP earn on the days with most liquidations? */
export function LiquidationDaysPanel({ read }: { read: ReadState<HlpDaily> }) {
  const phone = useIsPhone();
  const block = read.data?.results;
  const data = block?.data ?? null;
  const { dots, bound } = data ? resultDots(data) : { dots: [], bound: 1 };
  // Null, not false, with nothing to draw: the panel then keeps the height of its one line.
  const drawn = dots.length > 0 ? data : null;
  const compare = data?.compare ?? null;
  const held = dots.filter((dot) => dot.held).length;
  const state = stateOf(read, block);
  return (
    <Panel
      id="hlp-liquidation-days"
      title="HLP on liquidation days"
      suffix="one dot per day"
      source={["hyperliquid", "liquidterminal"]}
      {...state}
      status={data && dots.length === 0 ? "empty" : state.status}
      emptyLabel={state.emptyLabel ?? (data && data.liquidationsSince?.at == null ? storedText(data) : "No day with both figures yet")}
      skeleton="block"
      reserveHeight={330}
      capture={{ filename: "hlp-liquidation-days", claim: compare ? `HLP gained on ${compare.heavy.up} of the ${compare.heavy.days} days with most liquidations, and on ${compare.others.up} of the ${compare.others.days} others.` : undefined }}
      figures={
        compare && (
          <Figures>
            <Figure label="Up, days with most liquidations" value={`${compare.heavy.up} of ${compare.heavy.days}`} sub={`median day ${signedUsdText(compare.heavy.medianUsd)}`} />
            <Figure label="Up, other days" value={`${compare.others.up} of ${compare.others.days}`} sub={`median day ${signedUsdText(compare.others.medianUsd)}`} />
          </Figures>
        )
      }
      legend={
        drawn && (
          <>
            <Key>{"Up and down: HLP's own result, inner vaults included, deposits out. Across: liquidated over the same hours, log scale"}</Key>
            <Key>{daySpanText(dots)}</Key>
            {compare && <Key ink="amber">{`The quarter of the days with most liquidations, ${usdText(compare.heavy.fromUsd)} or more`}</Key>}
            <Key ink="blue">{compare ? "The other days" : "A day"}</Key>
            {held > 0 && <Key>{`Ring: ${plural(held, "day")} past the scale, held at its edge`}</Key>}
            {drawn.daysWithoutLiquidations > 0 && <Key>{`${plural(drawn.daysWithoutLiquidations, "day")} left out: liquidations not stored whole`}</Key>}
            {drawn.daysMissing > 0 && <Key>{`${plural(drawn.daysMissing, "day")} without a result`}</Key>}
            <Key>{storedText(drawn)}</Key>
          </>
        )
      }
    >
      {drawn && <ChartFill height={phone ? 230 : 270}>{(height) => <DayDots dots={dots} bound={bound} height={height} label={`HLP's daily result against the value liquidated, ${plural(dots.length, "day")}`} />}</ChartFill>}
    </Panel>
  );
}

/** Are many depositors leaving HLP, or a few large ones? */
export function FollowersPanel({ read }: { read: ReadState<HlpDaily> }) {
  const phone = useIsPhone();
  const block = read.data?.followers;
  const data = block?.data ?? null;
  const lines = data ? changeLines(data) : null;
  const change = data?.change ?? null;
  const state = stateOf(read, block);
  const since = lines ? dayText(lines.from) : "";
  const moved = change && lines ? { followers: returnText(change.followers[1] / change.followers[0] - 1), value: returnText(change.valueUsd[1] / change.valueUsd[0] - 1) } : null;
  const stops = lines?.followers.map((row) => row.at) ?? [];
  // The reading of the value nearest to a day's count, when it is of that day.
  const valueNear = (at: number) => {
    const near = lines?.value.reduce<{ at: number; value: number; usd: number } | null>((best, row) => (best === null || Math.abs(row.at - at) < Math.abs(best.at - at) ? row : best), null);
    return near && Math.abs(near.at - at) <= DAY_MS / 2 ? near : null;
  };
  return (
    <Panel
      id="hlp-followers"
      title="HLP followers and value"
      suffix={since ? `change since ${since}` : "change over time"}
      source={["hypedexer", "hyperliquid"]}
      {...state}
      status={(state.status === "ready" || state.status === "partial") && lines === null ? "empty" : state.status}
      emptyLabel={state.emptyLabel ?? "No day with both figures yet"}
      skeleton="block"
      reserveHeight={330}
      capture={{ filename: "hlp-followers-and-value", claim: moved ? `Since ${since}, HLP's followers changed by ${moved.followers} and its value by ${moved.value}.` : undefined }}
      figures={
        change && moved ? (
          <Figures>
            <Figure label="Followers" value={moved.followers} sub={`${countText(change.followers[1])} on ${dayText(change.to)}`} />
            <Figure label="HLP value" value={moved.value} sub={`${usdText(change.valueUsd[1])} on ${dayText(change.to)}`} />
          </Figures>
        ) : undefined
      }
      legend={
        lines && (
          <>
            <Key ink="amber">Followers, as the data source counts them (dotted)</Key>
            <Key ink="blue">Value of HLP: deposits, withdrawals and its own result</Key>
            <Key>Fewer followers: many leave. Same followers and less value: a few large ones do.</Key>
          </>
        )
      }
    >
      {lines && (
        <TimeLines
          lines={[
            { id: "value", stroke: "stroke-series-1", fill: "fill-series-1", points: lines.value, joinWithin: 16 * DAY_MS },
            { id: "followers", stroke: "stroke-series-4", fill: "fill-series-4", dashed: true, points: lines.followers, joinWithin: 1.6 * DAY_MS },
          ]}
          stops={stops}
          axis={(value) => `${value > 0 ? "+" : ""}${Number((value * 100).toFixed(1))}%`}
          height={phone ? 230 : 290}
          label={`Change of HLP's followers and value since ${since}`}
          describe={(index) => {
            const row = lines.followers[index];
            const near = valueNear(row.at);
            return `${dayText(row.at)}: ${countText(row.count)} followers, ${returnText(row.value)}${near ? `; value ${usdText(near.usd)}, ${returnText(near.value)}` : ""}`;
          }}
          tip={(index) => {
            const row = lines.followers[index];
            const near = valueNear(row.at);
            return (
              <>
                <TipTitle>{dayText(row.at)}</TipTitle>
                <TipLine>
                  <TipFigure label="Followers" value={`${countText(row.count)}, ${returnText(row.value)}`} />
                </TipLine>
                <TipLine>{near ? <TipFigure label="Value" value={`${usdText(near.usd)}, ${returnText(near.value)}`} /> : "No reading of the value that day"}</TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
