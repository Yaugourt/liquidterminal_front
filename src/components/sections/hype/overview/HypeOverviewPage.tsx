"use client";

import type { SourceId } from "@/components/socle/sources";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelView } from "@/components/socle/PanelView";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { useHypeOverview } from "@/services/hype";
import { useReadState } from "../../perpetuals/shared/read";
import { hypeDoor } from "../shared/bits";
import { changeText, countText, dayText, hypeText, plural, priceText, shareText, usdText } from "../shared/format";
import { HypeShell, type PanelRowEntry } from "../shared/HypeShell";
import { useTwinPart } from "../shared/Twin";
import { useHypePanel } from "../shared/panel";
import { nextPaymentText } from "../shared/reserve";
import { OVERVIEW_FAQ } from "./faq";
import { btcFalls, incomeWindow } from "./model";
import { OverviewReport } from "./OverviewReport";
import { CorrelationPanel } from "./panels/CorrelationPanel";
import { DayTablePanel } from "./panels/DayTablePanel";
import { DrawdownPanel } from "./panels/DrawdownPanel";
import { FallsPanel } from "./panels/FallsPanel";
import { FundPanel } from "./panels/FundPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { HoldersPanel } from "./panels/HoldersPanel";
import { IncomePanel } from "./panels/IncomePanel";
import { MonthsPanel } from "./panels/MonthsPanel";
import { PricePanel } from "./panels/PricePanel";
import { RangesPanel } from "./panels/RangesPanel";
import { ReservePanel } from "./panels/ReservePanel";
import { StakingPanel } from "./panels/StakingPanel";
import { SupplyPartsPanel } from "./panels/SupplyPartsPanel";
import { VolatilityPanel } from "./panels/VolatilityPanel";
import { VolumePanel } from "./panels/VolumePanel";
import { WeekdaysPanel } from "./panels/WeekdaysPanel";
import { correlation, drawdown, priceMonths, volatility } from "./trends";

const HL: readonly SourceId[] = ["hyperliquid"];
const OURS: readonly SourceId[] = ["liquidterminal"];

function Content() {
  const read = useReadState(useHypeOverview());
  const d = read.data;
  const glance = useHypePanel(read, d?.glance ?? null, HL);
  const price = useHypePanel(read, d?.price ?? null, HL);
  const supply = useHypePanel(read, d?.supplyParts ?? null, HL);
  const income = useHypePanel(read, d?.income ?? null, OURS);
  const fund = useHypePanel(read, d?.fund ?? null, HL);
  const staking = useHypePanel(read, d?.staking ?? null, HL);
  const holders = useHypePanel(read, d?.holders ?? null, OURS);
  const reserve = useHypePanel(read, d?.reserveYield ?? null, HL);
  const month = d?.income.data ? incomeWindow(d.income.data, "30d") : null;
  const circulating = d?.supplyParts.data?.parts.find((part) => part.key === "circulating");
  const falls = d?.price.data ? btcFalls(d.price.data, "52w")?.falls : null;
  const wait = "Loading";

  const chart = useTwinPart("chart") === "chart";
  const tables = usePanelView() === "tables";
  const candles = d?.price.data ?? null;
  const [months, under, linked, spread] = [candles && priceMonths(candles).filter((row) => row.change !== null), candles && drawdown(candles), candles && correlation(candles), candles && volatility(candles)];
  const few = (text: string | null | undefined | false) => text || (d ? "Too few days" : wait);

  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", title: "HYPE at a glance", kind: "figures", summary: wait, node: <GlancePanel block={d?.glance ?? null} state={glance} /> }] },
    {
      variant: "main-side",
      panels: [
        { block: "price", title: "How has the price of HYPE moved?", kind: "chart", size: "wide", summary: d?.price.data ? `Closed at ${priceText(d.price.data.lastCloseUsd)} on ${dayText(d.price.data.lastFullDay)}` : wait, node: <PricePanel block={d?.price ?? null} state={price} /> },
        { block: "supplyParts", title: "Supply", kind: "table", size: "medium", summary: circulating ? `${shareText(circulating.shareOfMax)} of the maximum circulates` : wait, node: <SupplyPartsPanel block={d?.supplyParts ?? null} state={supply} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "price", id: "drawdown", title: chart ? "How far is HYPE under its peak?" : "Falls of 20% and more", kind: "mixed", size: "medium", summary: few(under && `${changeText(under.now)} from the highest close`), node: <DrawdownPanel block={d?.price ?? null} state={price} /> },
        { block: "price", id: "months", title: chart ? "In which months did HYPE gain?" : "Month by month", kind: "mixed", size: tables ? "wide" : "medium", summary: few(months && months.length > 0 && `Up in ${months.filter((row) => (row.change ?? 0) > 0).length} of ${months.length} months`), node: <MonthsPanel block={d?.price ?? null} state={price} /> },
      ],
    },
    { variant: "full", panels: [{ block: "price", id: "btcFalls", title: "Does HYPE fall more when BTC falls?", kind: "chart", size: "wide", summary: falls ? `Fell more on ${shareText(falls.more / falls.days)} of the days BTC fell` : d ? "Too few days" : wait, node: <FallsPanel block={d?.price ?? null} state={price} /> }] },
    {
      variant: "thirds",
      panels: [
        { block: "price", id: "correlation", title: "Does HYPE move with BTC?", kind: "chart", size: "small", summary: few(linked && `Correlation of ${linked.now.toFixed(2)} over 60 days`), node: <CorrelationPanel block={d?.price ?? null} state={price} /> },
        { block: "price", id: "volatility", title: "Is HYPE wilder than BTC?", kind: "chart", size: "small", summary: few(spread && `x${(spread.now.hype / spread.now.btc).toFixed(2)} over 30 days`), node: <VolatilityPanel block={d?.price ?? null} state={price} /> },
        { block: "price", id: "ranges", title: "How far does HYPE move in a day?", kind: "chart", size: "small", summary: d ? "The days of the last year by their range" : wait, node: <RangesPanel block={d?.price ?? null} state={price} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "price", id: "volume", title: "How much HYPE trades on spot in a day?", kind: "chart", summary: d ? "On HYPE/USDC, by day" : wait, node: <VolumePanel block={d?.price ?? null} state={price} /> },
        { block: "price", id: "weekdays", title: "On which day of the week does HYPE trade most?", kind: "chart", summary: d ? "The last 26 weeks" : wait, node: <WeekdaysPanel block={d?.price ?? null} state={price} /> },
      ],
    },
    {
      variant: "main-side",
      panels: [
        { block: "income", title: "How much does Hyperliquid earn a day?", kind: "chart", summary: month && d?.income.data ? `${usdText(month.totalUsd)} in 30 days to ${dayText(d.income.data.lastDay)}` : wait, node: <IncomePanel block={d?.income ?? null} state={income} /> },
        { block: "fund", title: "How much does the fund buy a day?", kind: "chart", summary: d?.fund.data ? `Holds ${hypeText(d.fund.data.heldHype)} HYPE` : wait, node: <FundPanel block={d?.fund ?? null} state={fund} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "staking", title: "Staking", kind: "table", size: "medium", summary: d?.staking.data ? plural(d.staking.data.validators.active, "active validator") : wait, node: <StakingPanel block={d?.staking ?? null} state={staking} /> },
        { block: "holders", title: "Holders", kind: "table", size: "medium", summary: d?.holders.data ? `${countText(d.holders.data.holders)} addresses` : wait, node: <HoldersPanel block={d?.holders ?? null} state={holders} /> },
      ],
    },
    { variant: "full", panels: [{ block: "reserveYield", title: "Reserve yield", kind: "table", size: "wide", summary: d?.reserveYield.data ? `Next ${nextPaymentText(d.reserveYield.data, d.reserveYield.readTo)}` : wait, node: <ReservePanel block={d?.reserveYield ?? null} state={reserve} /> }] },
    { variant: "full", panels: [{ block: "price", id: "days", title: "Day by day", kind: "table", summary: d?.price.data ? `${plural(d.price.data.closes.days.length, "day")} of prices and volume` : wait, node: <DayTablePanel block={d?.price ?? null} state={price} /> }] },
  ];
  return <HypeShell read={read} href={hypeDoor("Overview").href} subject="The HYPE overview" rows={rows} faq={OVERVIEW_FAQ} report={(data) => <OverviewReport data={data} onRetry={read.refetch} />} />;
}

/** The Overview of the HYPE section, Screen and Report from one read. */
export function HypeOverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Content />
    </ViewModeProvider>
  );
}
