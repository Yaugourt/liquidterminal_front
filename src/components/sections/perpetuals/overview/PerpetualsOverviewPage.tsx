"use client";

import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsOverview, usePerpsSeries } from "@/services/perps";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { marketText } from "../shared/labels";
import { useReadState } from "../shared/read";
import { OVERVIEW_FAQ } from "./faq";
import { hourMarkets, hoursOfMarket, hourText } from "./hours";
import { CategoriesPanel } from "./panels/CategoriesPanel";
import { DexPanel } from "./panels/DexPanel";
import { FundingPanel } from "./panels/FundingPanel";
import { HoursPanel } from "./panels/HoursPanel";
import { LargestPanel } from "./panels/LargestPanel";
import { LiquidationsPanel } from "./panels/LiquidationsPanel";
import { MovesPanel } from "./panels/MovesPanel";
import { OrderCostPanel } from "./panels/OrderCostPanel";
import { RevenuePanel } from "./panels/RevenuePanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { SpotSharePanel } from "./panels/SpotSharePanel";
import { TwapFlowPanel } from "./panels/TwapFlowPanel";
import { OverviewReport } from "./report/OverviewReport";
import { newestReadAt, type OverviewRead } from "./useBlockPanel";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/**
 * The Overview tab of the Perpetuals section. The data is read once, here, and handed to the Screen view
 * and to the Report: switching view never reads again. The page shows every state of every panel (loading,
 * stale, partial, empty, failed with a retry) by itself, and never goes blank.
 */
function OverviewBody() {
  useTopOnViewSwitch();
  const overview = usePerpsOverview();
  const lines = usePerpsSeries();
  const read: OverviewRead = useReadState(overview);
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(newestReadAt(overview.data));
  const linesRead = useReadState(lines);
  const series = lines.data;
  // Read with no hourly volume (an older back or copy): no hours panel rather than an empty one.
  const hoursMarket = hourMarkets(series)[0];
  const busiest = hoursMarket ? hoursOfMarket(series, hoursMarket)?.busiest : null;
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  const rows: BoardRow[] = [
    { variant: "full", panels: [{ key: "ribbon", kind: "figures", node: <RibbonPanel read={read} /> }] },
    {
      variant: "halves",
      panels: [
        { key: "moves", kind: "table", size: "medium", node: <PhoneFold title="Price moves" summary="Largest rises and drops over 24 hours"><MovesPanel read={read} series={series} /></PhoneFold> },
        { key: "funding", kind: "table", size: "medium", node: <PhoneFold title="Funding" summary="Median annual rate, who pays, highest and lowest"><FundingPanel read={read} series={series} /></PhoneFold> },
      ],
    },
    { variant: "full", panels: [{ key: "largest", kind: "table", node: <PhoneFold title="Largest markets" summary="By volume and by open interest"><LargestPanel read={read} series={series} /></PhoneFold> }] },
    {
      variant: "full",
      panels:
        !series || hoursMarket
          ? [
              {
                key: "hours",
                kind: "chart",
                size: "wide",
                node: (
                  <PhoneFold title="Hours of activity" summary={busiest ? `${marketText(hoursMarket)} had its highest hourly median at ${hourText(busiest.hour)} UTC` : "Dollar volume by UTC hour, one dot a day"}>
                    <HoursPanel read={linesRead} />
                  </PhoneFold>
                ),
              },
            ]
          : [],
    },
    {
      variant: "thirds",
      panels: [
        { key: "categories", kind: "table", size: "small", node: <PhoneFold title="By category" summary="Volume of each category over 24 hours"><CategoriesPanel read={read} /></PhoneFold> },
        { key: "dex", kind: "table", size: "small", node: <PhoneFold title="By DEX" summary="Volume of each DEX over 24 hours"><DexPanel read={read} /></PhoneFold> },
        { key: "order-cost", kind: "table", size: "small", node: <PhoneFold title="Market order cost" summary="Cost of a market order, in basis points"><OrderCostPanel read={read} /></PhoneFold> },
      ],
    },
    {
      variant: "main-side",
      panels: [
        { key: "liquidations", kind: "chart", node: <PhoneFold title="Liquidations" summary="Longs and shorts liquidated over 24 hours"><LiquidationsPanel read={read} /></PhoneFold> },
        { key: "twap-flow", kind: "chart", node: <PhoneFold title="TWAP flow" summary="What ended TWAP orders bought and sold, by market"><TwapFlowPanel read={read} /></PhoneFold> },
      ],
    },
    { variant: "full", panels: [{ key: "fees", kind: "chart", node: <PhoneFold title="Fees paid" summary="Fees paid, 24 hours and by day"><RevenuePanel read={read} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "spot-share", kind: "chart", node: <PhoneFold title="Spot share of fees" summary="Spot part of the fees of each day"><SpotSharePanel read={read} /></PhoneFold> }] },
  ];

  return (
    <>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals" />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
          <Faq items={OVERVIEW_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{overview.data ? <OverviewReport overview={overview.data} series={series} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/perpetuals`: the Overview, in the view the server read from the address. */
export function PerpetualsOverviewPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <OverviewBody />
    </ViewModeProvider>
  );
}
