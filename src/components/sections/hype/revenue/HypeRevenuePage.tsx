"use client";

import type { SourceId } from "@/components/socle/sources";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { useHypeRevenue } from "@/services/hype";
import { useReadState } from "../../perpetuals/shared/read";
import { dayText, hypeText, usdText } from "../shared/format";
import { HypeShell, type PanelRowEntry } from "../shared/HypeShell";
import { useHypePanel } from "../shared/panel";
import { nextPaymentText } from "../shared/reserve";
import { REVENUE_FAQ } from "./faq";
import { incomeHypeSummary, incomeInHype, quarterText } from "./model";
import { DailyPanel } from "./panels/DailyPanel";
import { IncomeInHypePanel } from "./panels/IncomeInHypePanel";
import { QuartersPanel } from "./panels/QuartersPanel";
import { RecipientsPanel } from "./panels/RecipientsPanel";
import { ReservePanel } from "./panels/ReservePanel";
import { StatementPanel } from "./panels/StatementPanel";
import { WindowsPanel } from "./panels/WindowsPanel";
import { RevenueReport } from "./RevenueReport";

const OURS: readonly SourceId[] = ["liquidterminal"];
const HL: readonly SourceId[] = ["hyperliquid"];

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
  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "windows", title: "Protocol income at a glance", summary: wait, node: <WindowsPanel block={d?.windows ?? null} state={windows} /> }] },
    { variant: "full", panels: [{ block: "daily", title: "Protocol income by origin", summary: mean != null ? `${usdText(mean)} a day without the reserve payments` : d ? "Per day" : wait, node: <DailyPanel block={d?.daily ?? null} origins={origins} state={daily} /> }] },
    { variant: "full", panels: [{ block: "daily", id: "inHype", title: "Income in HYPE", summary: hypeDay != null ? `A day buys ${hypeText(hypeDay)} HYPE, median of 30 days` : d ? "No day can be divided" : wait, node: <IncomeInHypePanel block={d?.daily ?? null} state={daily} /> }] },
    { variant: "full", panels: [{ block: "statement", title: "Income statement", summary: d?.windows.data ? `By origin, to ${dayText(d.windows.data.lastDay)}` : wait, node: <StatementPanel block={d?.statement ?? null} state={statement} /> }] },
    {
      variant: "halves",
      panels: [
        { block: "quarters", title: "Mix by quarter", summary: quarter ? `${quarterText(quarter.quarter)}: ${usdText(quarter.totalUsd)}` : wait, node: <QuartersPanel block={d?.quarters ?? null} origins={origins} state={quarters} /> },
        { block: "recipients", title: "Who receives", summary: fund?.usd != null ? `Assistance Fund ${usdText(fund.usd)}` : d ? "Not all published" : wait, node: <RecipientsPanel block={d?.recipients ?? null} state={recipients} /> },
      ],
    },
    { variant: "full", panels: [{ block: "reserveYield", title: "Reserve yield", summary: d?.reserveYield.data ? `Next ${nextPaymentText(d.reserveYield.data, d.reserveYield.readTo)}` : wait, node: <ReservePanel block={d?.reserveYield ?? null} state={reserve} /> }] },
  ];
  return <HypeShell read={read} href="/hype/revenue" subject="The HYPE revenue" rows={rows} faq={REVENUE_FAQ} report={(data) => <RevenueReport data={data} onRetry={read.refetch} />} />;
}

/** The Revenue page of the HYPE section, Screen and Report from one read. */
export function HypeRevenuePage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Content />
    </ViewModeProvider>
  );
}
