"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Panel } from "@/components/socle/Panel";
import type { PanelStatus } from "@/components/socle/panel-state";
import { ChartFill } from "@/components/socle/PanelView";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { StatusLine } from "@/components/socle/StatusLine";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { GossipByDay, GossipDaily } from "@/services/priority-fees/gossip-daily";
import { BarChart, type BarSlot } from "../../../hype/shared/BarChart";
import { Key } from "../../../hype/shared/ink";
import type { ReadState } from "../../../perpetuals/shared/read";
import { gossipDailyLine } from "../gossip-daily";
import { countText, hypeText, shareText } from "../model";
import { slotInk } from "./GossipCostsChart";

const TITLE = "How much do the gossip auctions burn a day?";
const axisText = (hype: number) => (hype >= 1000 ? `${Number((hype / 1000).toFixed(1))}K` : String(hype));

/** One bar a closed UTC day, a colour a slot. A day with no auction recorded is hatched; one half recorded is lighter. */
export function GossipDayBars({ data, height }: { data: GossipByDay; height: number }) {
  const { days, slots, expected } = data;
  const bars = days.map((day): BarSlot => ({ key: day.day, mark: formatUtcDay(day.day), gap: day.total === null, running: !day.whole, stacks: [slots.map((slot, i) => ({ value: day.hype[i] ?? 0, ink: slotInk(slot) }))] }));
  return (
    <BarChart
      slots={bars}
      label={`HYPE burned by the gossip auctions each UTC day, by slot, ${formatUtcDay(days[0].day)} to ${formatUtcDay(days[days.length - 1].day)}`}
      axisText={axisText}
      totalText={hypeText}
      height={height}
      tip={(index) => {
        const { day, hype, total, read, sold } = days[index];
        return (
          <>
            <TipTitle>{formatUtcDay(day)}</TipTitle>
            {total === null ? (
              <TipLine>No auction of this day was recorded</TipLine>
            ) : (
              <>
                <TipLine><TipFigure label="Burned" value={`${hypeText(total)} HYPE`} /></TipLine>
                {slots.map((slot, i) => <TipLine key={slot}><TipFigure label={`Slot ${slot}`} value={hype[i] === null ? "not recorded" : hypeText(hype[i])} /></TipLine>)}
                <TipLine>{`${countText(read)} of ${countText(expected)} auctions recorded, ${countText(sold)} bought`}</TipLine>
              </>
            )}
          </>
        );
      }}
    />
  );
}

/** The part of the auctions of the days drawn that is recorded. */
export const recordedShare = ({ days, expected }: GossipByDay) => (days.length === 0 ? null : days.reduce((sum, day) => sum + day.read, 0) / (days.length * expected));

/** How much do the gossip auctions burn a day? The auctions the service recorded, added up by day and slot. */
export function GossipByDayPanel({ read, height }: { read: ReadState<GossipDaily>; height: number }) {
  const phone = useIsPhone();
  const line = gossipDailyLine(read.data);
  if (line) return <StatusLine title={TITLE}>{line}</StatusLine>;
  const block = read.data?.block;
  const data = block?.data ?? null;
  const status: PanelStatus = !block ? (read.hasError && !read.isLoading ? "error" : "loading") : block.status === "unavailable" ? "error" : block.status === "stale" || read.isStale ? "stale" : "ready";
  const whole = data?.days.filter((day) => day.whole) ?? [];
  const top = whole.length > 0 ? whole.reduce((best, day) => ((day.total ?? 0) > (best.total ?? 0) ? day : best)) : null;
  const [gaps, thin] = [data?.days.filter((day) => day.total === null).length ?? 0, data?.days.filter((day) => day.total !== null && !day.whole).length ?? 0];
  return (
    <Panel
      id="pf-gossip-daily"
      title={TITLE}
      suffix={data && !phone ? "per full UTC day" : undefined}
      source={["hyperliquid", "liquidterminal"]}
      status={status}
      readAt={block?.readAt ?? null}
      onRetry={read.refetch}
      skeleton="block"
      reserveHeight={height}
      capture={{ filename: "priority-gossip-burn-by-day" }}
      figures={
        data && top && (
          <Figures>
            <Figure label="Median day, HYPE" value={hypeText(data.summary.median)} sub={`${countText(data.summary.days)} whole days`} />
            <Figure label="Highest day, HYPE" size="sm" value={hypeText(top.total)} sub={formatUtcDay(top.day)} />
          </Figures>
        )
      }
      legend={
        data && (
          <>
            {data.slots.map((slot) => <Key key={slot} ink={slotInk(slot)}>{`Slot ${slot}`}</Key>)}
            <Key>{`A floor: ${shareText(recordedShare(data))} of the auctions are recorded, the others are not in it`}</Key>
            {thin > 0 && <Key>{`Lighter: ${thin} ${thin === 1 ? "day" : "days"} with under 90% of the auctions`}</Key>}
            {gaps > 0 && <Key>{`Hatched: ${gaps} ${gaps === 1 ? "day" : "days"} not recorded`}</Key>}
            <Key>Not added to the order priority: another mechanism</Key>
          </>
        )
      }
    >
      {data && <ChartFill height={height}>{(tall) => <GossipDayBars data={data} height={tall} />}</ChartFill>}
    </Panel>
  );
}
