"use client";

import type { SourceId } from "@/components/socle/sources";
import type { PanelView } from "@/components/socle/panel-view";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { useHypeBuybacks } from "@/services/hype";
import { useReadState } from "../../perpetuals/shared/read";
import { countText, hypeText, plural, priceText, shareText, usdText } from "../shared/format";
import { HypeShell, type PanelRowEntry } from "../shared/HypeShell";
import { useTwinPart } from "../shared/Twin";
import { useHypePanel } from "../shared/panel";
import { BuybacksReport } from "./BuybacksReport";
import { BUYBACKS_FAQ } from "./faq";
import { hoursOfDay, hourText } from "./model";
import { BesideIncomePanel } from "./panels/BesideIncomePanel";
import { DaysPanel } from "./panels/DaysPanel";
import { DipsPanel } from "./panels/DipsPanel";
import { EveryDayPanel } from "./panels/EveryDayPanel";
import { ExecutionsPanel } from "./panels/ExecutionsPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { HoursPanel } from "./panels/HoursPanel";
import { LatestPanel } from "./panels/LatestPanel";
import { PacePanel } from "./panels/PacePanel";
import { PaidInRangePanel } from "./panels/PaidInRangePanel";
import { PriceBinsPanel } from "./panels/PriceBinsPanel";
import { RunningPanel } from "./panels/RunningPanel";
import { ShareOfVolumePanel } from "./panels/ShareOfVolumePanel";
import { dips, runningTotal } from "./prices";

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
  const prices = useHypePanel(read, d?.prices ?? null, BOTH);
  const chart = useTwinPart("chart") === "chart";
  const sizes = useTwinPart("table") === "chart";
  const paid = d?.prices.data ?? null;
  const [falling, running] = [paid && dips(paid), d?.days.data ? runningTotal(d.days.data.days) : null];
  const spent = paid?.days.reduce((sum, row) => ({ usd: sum.usd + row.boughtUsd, hype: sum.hype + row.boughtHype }), { usd: 0, hype: 0 });
  const few = (text: string | null | undefined | false) => text || (d ? "Too few days yet" : "Loading");
  const all = d?.days.data?.windows.find((window) => window.key === "all");
  const last24 = d?.pace.data?.windows.find((window) => window.key === "24h");
  const hours = d?.pace.data ? hoursOfDay(d.pace.data) : null;
  const week = d?.executions.data?.windows.find((window) => window.key === "7d");
  const newest = d?.latest.data?.fills[0];
  const wait = "Loading";
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", title: "Assistance Fund at a glance", kind: "figures", summary: wait, node: <GlancePanel block={d?.glance ?? null} state={glance} /> }] },
    { variant: "full", panels: [{ block: "days", title: "How much does the fund buy a day?", kind: "chart", size: "wide", summary: all ? `${usdText(all.meanDayUsd)} a day over ${plural(all.daysRead, "day")}` : wait, node: <DaysPanel block={d?.days ?? null} today={d?.glance.data?.today ?? null} state={days} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "prices", title: "Does the fund buy low or high in the day?", kind: "chart", summary: few(paid?.meanPlaceInRange != null && `At ${shareText(paid.meanPlaceInRange)} of the range of the day on average`), node: <PaidInRangePanel block={d?.prices ?? null} state={prices} /> },
        { block: "prices", id: "dips", title: "Does the fund buy more when HYPE falls?", kind: "chart", summary: few(falling && `${plural(falling.rows.length, "day")} compared`), node: <DipsPanel block={d?.prices ?? null} state={prices} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "shareOfVolume", title: "How big a buyer is the fund?", kind: "chart", summary: d?.shareOfVolume.data ? `${shareText(d.shareOfVolume.data.totals.share)} of HYPE/USDC over ${plural(d.shareOfVolume.data.totals.days, "day")}` : wait, node: <ShareOfVolumePanel block={d?.shareOfVolume ?? null} state={volume} /> },
        { block: "prices", id: "priceBins", title: "At what prices did the fund buy?", kind: "chart", summary: few(spent && spent.hype > 0 && `${priceText(spent.usd / spent.hype)} on average`), node: <PriceBinsPanel block={d?.prices ?? null} state={prices} /> },
      ],
    },
    { variant: "full", panels: [{ block: "pace", title: "How fast does the fund buy?", kind: "chart", size: "wide", summary: last24?.meanHourUsd != null ? `${usdText(last24.meanHourUsd)} an hour over 24 hours` : d ? "By hour" : wait, node: <PacePanel block={d?.pace ?? null} state={pace} /> }] },
    { variant: "full", panels: [{ block: "pace", id: "hours", title: chart ? "At which hour does the fund buy most?" : "Hour by hour", kind: "mixed", size: chart ? "medium" : "wide", summary: hours ? `Busiest at ${hourText(hours.busiest.hour)} UTC, median ${usdText(hours.busiest.median)}` : d ? "Too few days are read" : wait, node: <HoursPanel block={d?.pace ?? null} state={pace} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "besideIncome", title: "Does the income go into HYPE?", kind: "chart", summary: d?.besideIncome.data ? `${usdText(d.besideIncome.data.totals.boughtUsd)} bought, ${usdText(d.besideIncome.data.totals.incomeUsd)} of income` : wait, node: <BesideIncomePanel block={d?.besideIncome ?? null} state={income} /> },
        { block: "days", id: "running", title: "How much has the fund bought over the days we keep?", kind: "chart", summary: few(running && `${hypeText(running.totalHype)} HYPE since the first day kept`), node: <RunningPanel block={d?.days ?? null} state={days} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "executions", title: sizes ? "Does the fund buy in small pieces?" : "Executions", kind: "mixed", size: "medium", summary: week ? (week.daysRead > 0 ? `${countText(week.fills)} in 7 days` : "The 7 days are not read yet") : wait, node: <ExecutionsPanel block={d?.executions ?? null} state={executions} /> },
        { block: "latest", title: "Latest executions", kind: "table", size: "medium", summary: newest ? `Newest ${usdText(newest.usd)}` : d ? "None in the day in progress" : wait, node: <LatestPanel block={d?.latest ?? null} state={latest} /> },
      ],
    },
    { variant: "full", panels: [{ block: "days", id: "everyDay", title: "Every day", kind: "table", summary: d?.days.data ? plural(d.days.data.days.length, "full day") : wait, node: <EveryDayPanel block={d?.days ?? null} prices={paid} state={days} /> }] },
  ];
  return <HypeShell read={read} href="/hype/buybacks" subject="The HYPE buybacks" rows={rows} faq={BUYBACKS_FAQ} report={(data) => <BuybacksReport data={data} onRetry={read.refetch} />} />;
}

/** The Buybacks page of the HYPE section, Screen and Report from one read. */
export function HypeBuybacksPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
