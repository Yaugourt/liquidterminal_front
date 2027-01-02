"use client";

import { useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard } from "@/components/socle/PanelBoard";
import { PanelStack } from "@/components/socle/PanelRow";
import type { PanelView } from "@/components/socle/panel-view";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { StatusLine } from "@/components/socle/StatusLine";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { TRADERS_REASON, useTradersActivity, useTradersDays, type ActivityHours, type ActivitySeriesWindow, type Block } from "@/services/traders";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { lineFor, sectionRows } from "../shared/board";
import { DAYS_WHOLE } from "../shared/days";
import { changePercentText, countText, pctSignedText, stampText } from "../shared/labels";
import { ACTIVITY_FAQ } from "./faq";
import { asDayCounts, HOURS_TEXT, lastAgainstUsual, WEEKDAYS, weekdayHabits } from "./model";
import { ActiveSeriesPanel } from "./panels/ActiveSeriesPanel";
import { ActivityGlancePanel } from "./panels/ActivityGlancePanel";
import { BtcMovePanel } from "./panels/BtcMovePanel";
import { FillsVolumePanel } from "./panels/FillsVolumePanel";
import { MarketsPanel } from "./panels/MarketsPanel";
import { MostActivePanel } from "./panels/MostActivePanel";
import { NormalDayPanel } from "./panels/NormalDayPanel";
import { WeekdayPanel } from "./panels/WeekdayPanel";
import { ActivityReport } from "./report/ActivityReport";

const TRADERS = HL_SECTIONS.find((section) => section.id === "traders");

const readTo = (blocks: ReadonlyArray<Block<unknown>>) => blocks.reduce<number | null>((max, block) => (block.readAt !== null && (max === null || block.readAt > max) ? block.readAt : max), null);

const WHOLE = { id: "activity", name: "Activity" } as const;

/**
 * The Traders Activity: are more or fewer addresses trading, on which days, and which execute the most. One read per
 * choice (`/traders/activity`, again every 60 s), and the closed days (`/traders/days`, every 10 minutes). On a phone the
 * glance comes first, everything else is folded.
 */
function ActivityBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const [series, setSeries] = useState<ActivitySeriesWindow>("30d");
  const [hours, setHours] = useState<ActivityHours>(24);
  const hook = useTradersActivity({ series, hours });
  const read = useReadState(hook);
  const data = read.data;
  const days = useReadState(useTradersDays());
  const to = data ? readTo([data.glance, data.series, data.mostActive]) : null;

  useReportReadTime(to);
  const section = TRADERS ? rebuiltGroup(TRADERS) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const failed = data === null && read.hasError && !read.isLoading;
  const s = data?.series.data ?? null;
  const top = data?.mostActive.data?.rows[0] ?? null;
  const active = days.data?.active;
  const counts = asDayCounts(active?.data?.rows ?? []);
  const busiest = weekdayHabits(counts).sort((x, y) => y.median - x.median)[0];
  const latest = lastAgainstUsual(counts);
  const seriesLine =
    data !== null && data.series.data === null && data.series.reasons.includes(TRADERS_REASON.seriesEmpty)
      ? { id: "series", node: <StatusLine title="Active traders, hour by hour">No hourly sample of the 24 hour count is stored yet. The API records one each hour; the chart appears with the first ones.</StatusLine> }
      : lineFor(read, WHOLE, "series", "The hourly count", data?.series);
  const daysLine = lineFor(days, DAYS_WHOLE, "active", "The counts of the closed days", active);
  const listLine = lineFor(read, WHOLE, "list", "The most active addresses", data?.mostActive);
  const w = HOURS_TEXT[hours];

  const rows = sectionRows([
    { variant: "full", panels: [{ key: "glance", kind: "figures", node: <ActivityGlancePanel read={read} />, line: lineFor(read, WHOLE, "glance", "The counts of traders", data?.glance) }] },
    {
      variant: "halves",
      panels: [
        { key: "series", kind: "chart", node: <ActiveSeriesPanel read={read} window={series} onWindow={setSeries} />, line: seriesLine, fold: { title: "Are more addresses trading?", summary: s?.change ? `${changePercentText(s.change.pct)} over the window` : "The 24 hour count, hour by hour" } },
        { key: "weekday", kind: "mixed", size: "medium", node: <WeekdayPanel read={days} />, line: daysLine, fold: { title: "Which weekday is the busiest?", summary: busiest ? `${WEEKDAYS[busiest.weekday]}, by the median day` : "One dot per closed day" } },
      ],
    },
    {
      variant: "halves",
      panels: [
        { key: "normal", kind: "mixed", size: "medium", node: <NormalDayPanel read={days} />, line: daysLine, fold: { title: "Was yesterday a normal day?", summary: latest ? `${pctSignedText(latest.last.value / latest.usual - 1)} against its weekday` : "Each day against its own weekday" } },
        { key: "btc", kind: "chart", node: <BtcMovePanel read={days} />, line: daysLine ?? lineFor(days, DAYS_WHOLE, "btc", "The daily BTC prices", days.data?.btc), fold: { title: "Do more people trade when Bitcoin moves?", summary: "One dot per closed day" } },
      ],
    },
    {
      variant: "halves",
      panels: [
        { key: "sizes", kind: "chart", node: <FillsVolumePanel read={read} hours={hours} onHours={setHours} />, line: listLine, fold: { title: "Many small trades, or a few big ones?", summary: `Fills and volume of the most active, ${w}` } },
        { key: "markets", kind: "chart", node: <MarketsPanel read={read} hours={hours} onHours={setHours} />, line: listLine, fold: { title: "One market, or hundreds?", summary: `Markets traded by the most active, ${w}` } },
      ],
    },
    { variant: "full", panels: [{ key: "list", kind: "table", node: <MostActivePanel read={read} hours={hours} onHours={setHours} phone={phone} />, line: listLine, fold: { title: "Most active addresses", summary: top ? `First ${countText(top.fills)} fills in ${w}` : "By fills, rows read" } }] },
  ]);

  return (
    <>
      <SectionHeader section={section} title="Traders" photo={PERPETUALS_PHOTO} activeHref="/traders/activity" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Activity could not be read" action={{ label: "Retry", onClick: retry }}>
              The counts did not come back. They are asked again on their own.
            </StatusLine>
          ) : (
            <PanelBoard rows={rows} />
          )}
          {to && <p className="px-1 text-[12px] leading-4 text-text-secondary">{`Data read up to ${stampText(to)}. Each panel gives its own read time.`}</p>}
          <Faq items={ACTIVITY_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data && to ? <ActivityReport data={data} closed={days.data} readAt={to} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the counts" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/traders/activity`, in the view the server read from the address. */
export function TradersActivityPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <ActivityBody />
    </ViewModeProvider>
  );
}
