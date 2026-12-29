"use client";

import type { SourceId } from "@/components/socle/sources";
import { ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { useHypeOverview } from "@/services/hype";
import { useReadState } from "../../perpetuals/shared/read";
import { hypeDoor } from "../shared/bits";
import { countText, dayText, hypeText, plural, priceText, shareText, usdText } from "../shared/format";
import { HypeShell, type PanelRowEntry } from "../shared/HypeShell";
import { useHypePanel } from "../shared/panel";
import { nextPaymentText } from "../shared/reserve";
import { OVERVIEW_FAQ } from "./faq";
import { btcFalls, incomeWindow } from "./model";
import { OverviewReport } from "./OverviewReport";
import { FallsPanel } from "./panels/FallsPanel";
import { FundPanel } from "./panels/FundPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { HoldersPanel } from "./panels/HoldersPanel";
import { IncomePanel } from "./panels/IncomePanel";
import { PricePanel } from "./panels/PricePanel";
import { ReservePanel } from "./panels/ReservePanel";
import { StakingPanel } from "./panels/StakingPanel";
import { SupplyPartsPanel } from "./panels/SupplyPartsPanel";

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

  const rows: PanelRowEntry[] = [
    { variant: "full", panels: [{ block: "glance", title: "HYPE at a glance", summary: wait, node: <GlancePanel block={d?.glance ?? null} state={glance} /> }] },
    {
      variant: "main-side",
      panels: [
        { block: "price", title: "Price", summary: d?.price.data ? `Closed at ${priceText(d.price.data.lastCloseUsd)} on ${dayText(d.price.data.lastFullDay)}` : wait, node: <PricePanel block={d?.price ?? null} state={price} /> },
        { block: "supplyParts", title: "Supply", summary: circulating ? `${shareText(circulating.shareOfMax)} of the maximum circulates` : wait, node: <SupplyPartsPanel block={d?.supplyParts ?? null} state={supply} /> },
      ],
    },
    { variant: "full", panels: [{ block: "price", id: "btcFalls", title: "HYPE when BTC falls", summary: falls ? `Fell more on ${shareText(falls.more / falls.days)} of the days BTC fell` : d ? "Too few days" : wait, node: <FallsPanel block={d?.price ?? null} state={price} /> }] },
    {
      variant: "main-side",
      panels: [
        { block: "income", title: "Protocol income", summary: month && d?.income.data ? `${usdText(month.totalUsd)} in 30 days to ${dayText(d.income.data.lastDay)}` : wait, node: <IncomePanel block={d?.income ?? null} state={income} /> },
        { block: "fund", title: "Assistance Fund", summary: d?.fund.data ? `Holds ${hypeText(d.fund.data.heldHype)} HYPE` : wait, node: <FundPanel block={d?.fund ?? null} state={fund} /> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { block: "staking", title: "Staking", summary: d?.staking.data ? plural(d.staking.data.validators.active, "active validator") : wait, node: <StakingPanel block={d?.staking ?? null} state={staking} /> },
        { block: "holders", title: "Holders", summary: d?.holders.data ? `${countText(d.holders.data.holders)} addresses` : wait, node: <HoldersPanel block={d?.holders ?? null} state={holders} /> },
      ],
    },
    { variant: "full", panels: [{ block: "reserveYield", title: "Reserve yield", summary: d?.reserveYield.data ? `Next ${nextPaymentText(d.reserveYield.data, d.reserveYield.readTo)}` : wait, node: <ReservePanel block={d?.reserveYield ?? null} state={reserve} /> }] },
  ];
  return <HypeShell read={read} href={hypeDoor("Overview").href} subject="The HYPE overview" rows={rows} faq={OVERVIEW_FAQ} report={(data) => <OverviewReport data={data} onRetry={read.refetch} />} />;
}

/** The Overview of the HYPE section, Screen and Report from one read. */
export function HypeOverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Content />
    </ViewModeProvider>
  );
}
