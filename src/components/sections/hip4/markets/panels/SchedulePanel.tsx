"use client";

import type { DoorTarget } from "@/components/socle/DoorLink";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { Hip4Category, Hip4Markets, Hip4ScheduleDay } from "@/services/hip4";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayWithYear } from "../../activity/labels";
import { dayText } from "../../settled/labels";
import { Bars } from "../../shared/Bars";
import { hip4Door } from "../../shared/doors";
import { categoryText } from "../../shared/labels";
import { CATEGORY_CLASS, marketsText } from "../labels";
import { scheduleCategories, scheduleFacts } from "../model";
import type { Hip4MarketsTabRead } from "../read";

const pick = (answer: Hip4Markets) => answer.schedule;
const EXPECTED = ["hyperliquid"] as const;

function dayTip(day: Hip4ScheduleDay, categories: readonly Hip4Category[]) {
  return (
    <>
      <TipTitle>{`${dayWithYear(day.at)}, UTC day`}</TipTitle>
      <TipLine>
        <TipFigure label="Markets closing" value={formatCount(day.total)} />
      </TipLine>
      <TipLine>
        {categories.map((category) => (
          <TipFigure key={category} label={categoryText(category)} value={formatCount(day.byCategory[category] ?? 0)} />
        ))}
      </TipLine>
    </>
  );
}

/** The colours of the categories that have a bar. */
export function CategoryKeys({ categories }: { categories: readonly Hip4Category[] }) {
  return categories.map((category) => (
    <span key={category} className="flex items-center gap-1.5">
      <i aria-hidden className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]", CATEGORY_CLASS[category].swatch)} />
      {categoryText(category)}
    </span>
  ));
}

/** One bar a day, stacked by category, each day's count over it: the chart of the panel and of the Report. */
export function ScheduleBars({ days, label, height = 220 }: { days: readonly Hip4ScheduleDay[]; label: string; height?: number }) {
  const categories = scheduleCategories(days);
  return (
    <Bars
      label={label}
      from="start"
      whole
      height={height}
      valueText={formatCount}
      bars={days.map((day) => ({
        key: String(day.at),
        value: day.total,
        parts: categories.map((category) => ({ value: day.byCategory[category] ?? 0, className: CATEGORY_CLASS[category].fill })),
      }))}
      axisText={(value) => formatCount(value)}
      slotText={(index) => formatUtcDay(days[index]?.at ?? 0)}
      tip={(index) => (days[index] ? dayTip(days[index], categories) : null)}
    />
  );
}

/** When the live markets close: one bar per UTC day of the next 14, the day of the reading first. The Overview shows it too. */
export function SchedulePanel({ read, door = hip4Door("Settled") }: { read: Hip4MarketsTabRead; door?: DoorTarget }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const data = read.data?.schedule.data ?? null;
  const readAt = read.data?.schedule.readAt ?? null;
  const days = data?.days ?? [];
  const facts = scheduleFacts(days);
  const span = `${formatCount(days.length)} days`;

  return (
    <Panel
      id="hip4-markets-schedule"
      title="Closing schedule"
      suffix={data ? `live markets, next ${formatCount(days.length)} UTC days` : "live markets, per UTC day"}
      capture={{ filename: "hip4-closing-schedule", claim: data ? `${marketsText(facts.within)} on HIP-4 close in the next ${span}.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label={`Within ${span}`} value={formatCount(facts.within)} sub="live markets" />
            {facts.busiest && <Figure label="Busiest day" size="sm" value={formatCount(facts.busiest.total)} sub={`${dayText(facts.busiest.at, readAt)}, UTC day`} />}
            <Figure label="Later" size="sm" value={formatCount(data.later.total)} sub={`after ${span}`} />
          </Figures>
        )
      }
      legend={
        <Legend>
          <CategoryKeys categories={scheduleCategories(days)} />
          <span>The first day counts from the read</span>
          <span>A match closes at its start</span>
        </Legend>
      }
      door={door}
      skeleton="block"
      reserveHeight={260}
      {...state}
    >
      <ChartFill height={220}>{(height) => <ScheduleBars days={days} height={height} label={`Live markets by UTC day of their closing time, next ${span}`} />}</ChartFill>
    </Panel>
  );
}
