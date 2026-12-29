"use client";

import type { SourceId } from "@/components/socle/sources";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { useHypeBuybacks } from "@/services/hype";
import { useReadState } from "../../perpetuals/shared/read";
import { countText, plural, shareText, usdText } from "../shared/format";
import { HypeShell, type PanelRowEntry } from "../shared/HypeShell";
import { useHypePanel } from "../shared/panel";
import { BuybacksReport } from "./BuybacksReport";
import { BUYBACKS_FAQ } from "./faq";
import { hoursOfDay, hourText } from "./model";
import { BesideIncomePanel } from "./panels/BesideIncomePanel";
import { DaysPanel } from "./panels/DaysPanel";
import { ExecutionsPanel } from "./panels/ExecutionsPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { HoursPanel } from "./panels/HoursPanel";
import { LatestPanel } from "./panels/LatestPanel";
import { PacePanel } from "./panels/PacePanel";
import { ShareOfVolumePanel } from "./panels/ShareOfVolumePanel";

const HL: readonly SourceId[] = ["hyperliquid"];
const BOTH: readonly SourceId[] = ["liquidterminal", "hyperliquid"];

function Content() {
  const read = useReadState(useHypeBuybacks());
  const d = read.data;
  const glance = useHypePanel(read, d?.glance ?? null, HL);
  const days = useHypePanel(read, d?.days ?? null, BOTH);
  const volume = useHypePanel(read, d?.shareOfVolume ?? null, BOTH);
  const pace = useHypePanel(read, d?.pace ?? null, BOTH);
  const income = useHypePanel(read, d?.besideIncome ?? null, BOTH);
  const executions = useHypePanel(read, d?.executions ?? null, BOTH);
  const latest = useHypePanel(read, d?.latest ?? null, HL);
  const all = d?.days.data?.windows.find((window) => window.key === "all");
  const last24 = d?.pace.data?.windows.find((window) => window.key === "24h");
  const hours = d?.pace.data ? hoursOfDay(d.pace.data) : null;
  const week = d?.executions.data?.windows.find((window) => window.key === "7d");
  const newest = d?.latest.data?.fills[0];
  const wait = "Loading";
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", title: "Assistance Fund at a glance", summary: wait, node: <GlancePanel block={d?.glance ?? null} state={glance} /> }] },
    { variant: "full", panels: [{ block: "days", title: "Buybacks per day", summary: all ? `${usdText(all.meanDayUsd)} a day over ${plural(all.daysRead, "day")}` : wait, node: <DaysPanel block={d?.days ?? null} today={d?.glance.data?.today ?? null} state={days} /> }] },
    { variant: "full", panels: [{ block: "shareOfVolume", title: "Share of the HYPE volume", summary: d?.shareOfVolume.data ? `${shareText(d.shareOfVolume.data.totals.share)} of HYPE/USDC over ${plural(d.shareOfVolume.data.totals.days, "day")}` : wait, node: <ShareOfVolumePanel block={d?.shareOfVolume ?? null} state={volume} /> }] },
    { variant: "full", panels: [{ block: "pace", title: "Buying pace", summary: last24?.meanHourUsd != null ? `${usdText(last24.meanHourUsd)} an hour over 24 hours` : d ? "By hour" : wait, node: <PacePanel block={d?.pace ?? null} state={pace} /> }] },
    { variant: "full", panels: [{ block: "pace", id: "hours", title: "Hour of the day", summary: hours ? `Busiest at ${hourText(hours.busiest.hour)} UTC, median ${usdText(hours.busiest.median)}` : d ? "Too few days are read" : wait, node: <HoursPanel block={d?.pace ?? null} state={pace} /> }] },
    { variant: "full", panels: [{ block: "besideIncome", title: "Buybacks and income", summary: d?.besideIncome.data ? `${usdText(d.besideIncome.data.totals.boughtUsd)} bought, ${usdText(d.besideIncome.data.totals.incomeUsd)} of income` : wait, node: <BesideIncomePanel block={d?.besideIncome ?? null} state={income} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "executions", title: "Executions", summary: week ? (week.daysRead > 0 ? `${countText(week.fills)} in 7 days` : "The 7 days are not read yet") : wait, node: <ExecutionsPanel block={d?.executions ?? null} state={executions} /> },
        { block: "latest", title: "Latest executions", summary: newest ? `Newest ${usdText(newest.usd)}` : d ? "None in the day in progress" : wait, node: <LatestPanel block={d?.latest ?? null} state={latest} /> },
      ],
    },
  ];
  return <HypeShell read={read} href="/hype/buybacks" subject="The HYPE buybacks" rows={rows} faq={BUYBACKS_FAQ} report={(data) => <BuybacksReport data={data} onRetry={read.refetch} />} />;
}

/** The Buybacks page of the HYPE section, Screen and Report from one read. */
export function HypeBuybacksPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Content />
    </ViewModeProvider>
  );
}
