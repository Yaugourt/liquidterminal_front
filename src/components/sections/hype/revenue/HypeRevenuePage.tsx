"use client";

import type { SourceId } from "@/components/socle/sources";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelView } from "@/components/socle/PanelView";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { useHypeRevenue } from "@/services/hype";
import { useReadState } from "../../perpetuals/shared/read";
import { changeText, dayText, hypeText, plural, usdText } from "../shared/format";
import { HypeShell, type PanelEntry, type PanelRowEntry } from "../shared/HypeShell";
import { originsNotRead } from "../shared/income";
import { ORIGIN_LABEL } from "../shared/labels";
import { useTwinPart } from "../shared/Twin";
import { byWeekday } from "../shared/weekdays";
import { useHypePanel } from "../shared/panel";
import { nextPaymentText } from "../shared/reserve";
import { REVENUE_FAQ } from "./faq";
import { dailyRows, feesStart, incomeHypeSummary, incomeInHype, quarterLacks, quarterText, RESERVE_TITLE } from "./model";
import { BestDaysPanel } from "./panels/BestDaysPanel";
import { DailyPanel } from "./panels/DailyPanel";
import { DayTablePanel } from "./panels/DayTablePanel";
import { IncomeInHypePanel } from "./panels/IncomeInHypePanel";
import { MonthsPanel } from "./panels/MonthsPanel";
import { NewSourcesPanel } from "./panels/NewSourcesPanel";
import { QuartersPanel } from "./panels/QuartersPanel";
import { RecipientsPanel } from "./panels/RecipientsPanel";
import { ReservePanel } from "./panels/ReservePanel";
import { StatementPanel } from "./panels/StatementPanel";
import { TwoYearsPanel } from "./panels/TwoYearsPanel";
import { WeekdaysPanel } from "./panels/WeekdaysPanel";
import { WildDaysPanel } from "./panels/WildDaysPanel";
import { WindowsPanel } from "./panels/WindowsPanel";
import { RevenueReport } from "./RevenueReport";
import { atSameAge, incomeMonths, incomeReadings, lastMonthText, newSourcesNotRead, noWholeDayText, sourceStarts, twoYears, wildDays } from "./trends";

const OURS: readonly SourceId[] = ["liquidterminal"];
const HL: readonly SourceId[] = ["hyperliquid"];

/** Two panels side by side. When one of them only has a sentence to say, each takes the width: the sentence would stand beside a hole as tall as its neighbour. */
const halves = (panels: readonly [PanelEntry, PanelEntry], empty: readonly [boolean, boolean]): PanelRowEntry[] =>
  empty[0] === empty[1] ? [{ variant: "halves", panels }] : panels.map((panel) => ({ variant: "full", panels: [panel] }));

function Content() {
  const read = useReadState(useHypeRevenue());
  const d = read.data;
  const windows = useHypePanel(read, d?.windows ?? null, OURS);
  const daily = useHypePanel(read, d?.daily ?? null, OURS);
  const statement = useHypePanel(read, d?.statement ?? null, OURS);
  const quarters = useHypePanel(read, d?.quarters ?? null, OURS);
  const recipients = useHypePanel(read, d?.recipients ?? null, OURS);
  const reserve = useHypePanel(read, d?.reserveYield ?? null, HL);
  const origins = d?.windows.data?.origins ?? d?.statement.data?.rows ?? [];
  const mean = d?.daily.data?.stats.find((row) => row.key === "30d")?.meanExcludingReserveUsd;
  const quarter = d?.quarters.data?.quarters.at(-1);
  const fund = d?.recipients.data?.rows.find((row) => row.key === "assistanceFund");
  const inHype = d?.daily.data ? incomeInHype(d.daily.data) : [];
  const hypeDay = incomeHypeSummary(inHype, inHype)?.last.median;
  const wait = "Loading";
  const chart = useTwinPart("chart") === "chart";
  const tables = usePanelView() === "tables";
  const series = d?.daily.data ?? null;
  const [wild, years, months, even] = [series && wildDays(series), series && twoYears(series), series && incomeMonths(series), series && atSameAge(sourceStarts(series))];
  const weekdays = series && byWeekday(incomeReadings(series).map((row) => ({ day: row.day, value: row.usd })));
  const noWhole = series && noWholeDayText(series) ? "No day has all its origins" : null;
  const few = (text: string | null | undefined | false) => text || noWhole || (d ? "Too few days" : wait);
  const lacks = quarter && quarterLacks(quarter, originsNotRead(origins));
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "windows", title: "Protocol income at a glance", kind: "figures", summary: wait, node: <WindowsPanel block={d?.windows ?? null} state={windows} /> }] },
    { variant: "full", panels: [{ block: "daily", title: "How much does Hyperliquid earn a day?", kind: "chart", size: "wide", summary: mean != null ? `${usdText(mean)} a day without the reserve payments` : (noWhole ?? (d ? "Per day" : wait)), node: <DailyPanel block={d?.daily ?? null} origins={origins} state={daily} /> }] },
    ...halves(
      [
        { block: "daily", id: "wildDays", title: "Does Hyperliquid earn more when BTC is wild?", kind: "chart", summary: few(wild && `x${(wild.wild.medianUsd / wild.calm.medianUsd).toFixed(1)} on the wildest third of the days`), node: <WildDaysPanel block={d?.daily ?? null} state={daily} /> },
        { block: "daily", id: "twoYears", title: "Does Hyperliquid earn more than a year ago?", kind: "chart", summary: few(years && `${changeText(years.lastTotal / years.beforeTotal - 1)} over 365 days`), node: <TwoYearsPanel block={d?.daily ?? null} state={daily} /> },
      ],
      [series !== null && !wild, series !== null && !years]
    ),
    { variant: "full", panels: [{ block: "statement", title: "Income statement", kind: "table", summary: d?.windows.data ? `By origin, to ${dayText(d.windows.data.lastDay)}` : wait, node: <StatementPanel block={d?.statement ?? null} state={statement} /> }] },
    { variant: "full", panels: [{ block: "daily", id: "inHype", title: chart ? "How much HYPE does a day of income buy?" : "Income in HYPE by quarter", kind: "mixed", size: "wide", summary: few(hypeDay != null && `${hypeText(hypeDay)} HYPE, median of 30 days`), node: <IncomeInHypePanel block={d?.daily ?? null} state={daily} /> }] },
    ...halves(
      [
        { block: "recipients", title: "Who receives", kind: "table", size: "wide", summary: fund?.usd != null ? `Assistance Fund ${usdText(fund.usd)}` : d ? "Not all published" : wait, node: <RecipientsPanel block={d?.recipients ?? null} state={recipients} /> },
        { block: "daily", id: "bestDays", title: "Best and worst days", kind: "table", size: "wide", summary: noWhole ?? (d ? "The most and the least in a day" : wait), node: <BestDaysPanel block={d?.daily ?? null} state={daily} /> },
      ],
      [false, noWhole !== null]
    ),
    ...halves(
      [
        { block: "daily", id: "months", title: chart ? "Which months earned the most?" : "Month by month", kind: "mixed", size: tables ? "wide" : "medium", summary: few(months && lastMonthText(months)), node: <MonthsPanel block={d?.daily ?? null} state={daily} /> },
        { block: "quarters", title: "Where does the income come from?", kind: "chart", summary: quarter ? `${quarterText(quarter.quarter)}: ${usdText(quarter.totalUsd)}${lacks ? `, ${lacks.short}` : ""}` : wait, node: <QuartersPanel block={d?.quarters ?? null} origins={origins} state={quarters} /> },
      ],
      [noWhole !== null, false]
    ),
    ...halves(
      [
        { block: "daily", id: "weekdays", title: "Which day of the week earns the most?", kind: "chart", summary: noWhole ?? (d ? "The last 26 weeks" : wait), node: <WeekdaysPanel block={d?.daily ?? null} state={daily} /> },
        { block: "daily", id: "newSources", title: "Which new source of income grew fastest?", kind: "chart", summary: even ? `${ORIGIN_LABEL[even.rows[0].source.id]}: ${usdText(even.rows[0].usd)} in its first ${plural(even.age, "day")}` : series ? (newSourcesNotRead(series).length > 0 ? "At least one source was never read" : "Too few days") : wait, node: <NewSourcesPanel block={d?.daily ?? null} state={daily} /> },
      ],
      [series !== null && !weekdays, series !== null && !even]
    ),
    { variant: "full", panels: [{ block: "reserveYield", title: RESERVE_TITLE[chart ? "chart" : "table"], kind: "mixed", size: "wide", summary: d?.reserveYield.data ? `Next ${nextPaymentText(d.reserveYield.data, d.reserveYield.readTo)}` : wait, node: <ReservePanel block={d?.reserveYield ?? null} state={reserve} /> }] },
    { variant: "full", panels: [{ block: "daily", id: "days", title: "Day by day", kind: "table", summary: series ? `${dailyRows(series, "all", feesStart(origins)).length} days by origin` : wait, node: <DayTablePanel block={d?.daily ?? null} origins={origins} state={daily} /> }] },
  ];
  return <HypeShell read={read} href="/hype/revenue" subject="The HYPE revenue" rows={rows} faq={REVENUE_FAQ} report={(data) => <RevenueReport data={data} onRetry={read.refetch} />} />;
}

/** The Revenue page of the HYPE section, Screen and Report from one read. */
export function HypeRevenuePage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
