"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { Bars } from "@/components/socle/charts/Bars";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { Hip4DeployerPage } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayWithYear } from "../../activity/labels";
import { dayText } from "../../settled/labels";
import { plural } from "../../deployers/labels";
import { deployerLabel } from "../../shared/DeployerName";
import { closingCalendar, type CalendarDay } from "../charts-model";
import type { Hip4DeployerPageRead } from "../read";

const pick = (page: Hip4DeployerPage) => page.markets;
const EXPECTED = ["hyperliquid"] as const;

const marketsText = (count: number) => plural(count, "market", "markets");

function dayTip(day: CalendarDay, first: boolean) {
  return (
    <>
      <TipTitle>{`${dayWithYear(day.at)}, UTC day`}</TipTitle>
      <TipLine>
        <TipFigure label="Markets closing" value={formatCount(day.markets)} />
      </TipLine>
      {first && <TipLine>Today: only what closes after the reading</TipLine>}
    </>
  );
}

/** When the deployer's live markets come due: one bar per UTC day, from the day of the read to the last closing. */
export function ClosingCalendarPanel({ read }: { read: Hip4DeployerPageRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.markets.data ?? null;
  const readAt = read.data?.markets.readAt ?? null;
  const name = read.data ? deployerLabel(read.data.deployer) : "";
  const calendar = closingCalendar(data?.rows ?? [], readAt);
  const busiest = calendar.days.reduce<CalendarDay | null>((best, day) => (day.markets > (best?.markets ?? 0) ? day : best), null);
  const last = calendar.days[calendar.days.length - 1];
  const bound = data !== null && data.total > data.rows.length;

  return (
    <Panel
      id="hip4-deployer-calendar"
      title="Closing calendar"
      suffix="live markets, per UTC day"
      capture={{ filename: "hip4-deployer-closing-calendar", claim: busiest ? `${name} · ${marketsText(busiest.markets)} close on ${formatUtcDay(busiest.at)} (UTC), its busiest day.` : undefined }}
      figures={
        busiest &&
        last && (
          <Figures>
            <Figure label="Busiest day" value={formatCount(busiest.markets)} sub={`${dayText(busiest.at, readAt)}, UTC day`} />
            <Figure label="Days with a closing" size="sm" value={formatCount(calendar.busyDays)} sub={`of ${formatCount(calendar.days.length)} days, to ${dayText(last.at, readAt)}`} />
          </Figures>
        )
      }
      legend={
        <Legend>
          <span>Today: only what closes after the reading</span>
          {data?.rows.some((row) => row.category === "sports") && <span>A match closes at its start</span>}
          {calendar.awaiting > 0 && <span>{`Not drawn: ${marketsText(calendar.awaiting)} awaiting a result`}</span>}
          {calendar.noTime > 0 && <span>{`Not drawn: ${marketsText(calendar.noTime)} with no closing time`}</span>}
          {calendar.later > 0 && <span>{`Not drawn: ${marketsText(calendar.later)} closing later`}</span>}
          {bound && data && <span>{`Only the ${formatCount(data.rows.length)} with the most contracts, of ${formatCount(data.total)}`}</span>}
        </Legend>
      }
      skeleton="block"
      reserveHeight={240}
      {...state}
    >
      {calendar.days.length > 0 && (
        <ChartFill height={200}>
          {(height) => (
            <Bars
              label={`Live markets of ${name} by the UTC day they close`}
              from="start"
              whole
              height={height}
              valueText={formatCount}
              bars={calendar.days.map((day) => ({ key: String(day.at), value: day.markets }))}
              axisText={formatCount}
              slotText={(index) => formatUtcDay(calendar.days[index]?.at ?? 0)}
              tip={(index) => (calendar.days[index] ? dayTip(calendar.days[index], index === 0) : null)}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
