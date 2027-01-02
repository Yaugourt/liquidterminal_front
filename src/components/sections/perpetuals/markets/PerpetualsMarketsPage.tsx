"use client";

import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { PhoneFold } from "../shared/checkup/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsMarkets } from "@/services/perps";
import { useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { MARKETS_FAQ } from "./faq";
import { AllMarketsPanel } from "./panels/AllMarketsPanel";
import { CapPanel } from "./panels/CapPanel";
import { CategoriesPanel } from "./panels/CategoriesPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { LeveragePanel } from "./panels/LeveragePanel";
import { MovesPanel } from "./panels/MovesPanel";
import { FundingSpreadPanel, MoveSpreadPanel } from "./panels/SpreadPanels";
import { VolumeSharePanel } from "./panels/VolumeSharePanel";
import { MarketsReport } from "./report/MarketsReport";
import { newestOf } from "./useMarketsPanel";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/**
 * The Markets tab of the Perpetuals section. The list is read once, here, and handed to the Screen view and
 * to the Report: switching view never reads again. Every figure is worked out from the rows of that one
 * answer, and every panel shows its own states (loading, stale, partial, empty, failed with a retry).
 */
function MarketsBody() {
  useTopOnViewSwitch();
  const markets = usePerpsMarkets();
  const read = useReadState(markets);
  const answer = markets.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? newestOf(answer.readAt, answer.capsReadAt, answer.categoriesReadAt) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  const rows: BoardRow[] = [
    { variant: "full", panels: [{ key: "glance", kind: "figures", node: <GlancePanel read={read} /> }] },
    {
      align: "start",
      variant: "halves",
      panels: [
        { key: "moves", kind: "table", size: "medium", node: <PhoneFold title="Price moves" summary="Largest rises and drops over 24 hours"><MovesPanel read={read} /></PhoneFold> },
        { key: "cap", kind: "table", size: "medium", node: <PhoneFold title="Open interest cap" summary="Markets closest to their cap"><CapPanel read={read} /></PhoneFold> },
      ],
    },
    {
      variant: "halves",
      panels: [
        { key: "move-spread", kind: "chart", node: <PhoneFold title="24h moves" summary="Every market's change, by category"><MoveSpreadPanel read={read} /></PhoneFold> },
        { key: "funding-spread", kind: "chart", node: <PhoneFold title="Funding rates" summary="Every market's rate, by category"><FundingSpreadPanel read={read} /></PhoneFold> },
      ],
    },
    { variant: "full", panels: [{ key: "all", kind: "table", node: <PhoneFold title="All perpetuals" summary="Every market, its volume, open interest and funding"><AllMarketsPanel read={read} /></PhoneFold> }] },
    {
      variant: "halves",
      panels: [
        { key: "categories", kind: "table", size: "medium", node: <PhoneFold title="By category" summary="Markets and volume of each category"><CategoriesPanel read={read} /></PhoneFold> },
        { key: "leverage", kind: "table", size: "medium", node: <PhoneFold title="By max leverage" summary="Markets and volume by their maximum leverage"><LeveragePanel read={read} /></PhoneFold> },
      ],
    },
    { variant: "full", panels: [{ key: "volume-share", kind: "chart", node: <PhoneFold title="Volume concentration" summary="Share of the markets against share of the volume"><VolumeSharePanel read={read} /></PhoneFold> }] },
  ];

  return (
    <>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/markets" />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
          <Faq items={MARKETS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {answer && answer.rows.length > 0 ? <MarketsReport data={answer} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText={answer ? "No market to report" : "Reading the figures"} />}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/perpetuals/markets`: the Markets tab, in the view the server read from the address. */
export function PerpetualsMarketsPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <MarketsBody />
    </ViewModeProvider>
  );
}
