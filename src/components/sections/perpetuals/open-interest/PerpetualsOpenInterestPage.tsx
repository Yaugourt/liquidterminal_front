"use client";

import { useCallback, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import type { PanelView } from "@/components/socle/panel-view";
import { PhoneFold } from "../shared/checkup/PhoneFold";
import { WhenVisible } from "../shared/checkup/WhenVisible";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsOi, usePerpsOiScopeHistory } from "@/services/perps";
import { useMatchedReadState, useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { OI_FAQ } from "./faq";
import { OiHistoryProvider } from "./history/OiHistoryProvider";
import { newestRead } from "./model";
import { CapsPanel } from "./panels/CapsPanel";
import { CategoryPanel } from "./panels/CategoryPanel";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { DexPanel } from "./panels/DexPanel";
import { Hip3SharePanel } from "./panels/Hip3SharePanel";
import { DEFAULT_SELECTION, HistoryPanel, type HistorySelection } from "./panels/HistoryPanel";
import { LimitsPanel, limitsNotRead } from "./panels/LimitsPanel";
import { MarketsPanel } from "./panels/MarketsPanel";
import { MoversPanel } from "./panels/MoversPanel";
import { PressurePanel } from "./panels/PressurePanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { SplitPanel } from "./panels/SplitPanel";
import { TurnoverPanel } from "./panels/TurnoverPanel";
import { OpenInterestReport } from "./report/OpenInterestReport";
import type { OiRead } from "./useOiPanel";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/**
 * The Open interest tab of the Perpetuals section. Two reads are made here and handed to the Screen view and to the
 * Report, so switching view never reads again: the live answer (`/perps/oi`, every panel but one) and the hourly
 * history of the perimeter the visitor chose (`/perps/oi/history`, on its own pace). A market's hourly history is
 * asked for only when a visitor opens one, and the two perimeters of the HIP-3 share when that panel comes on screen. Every panel shows its own states (loading, stale, partial, empty, failed
 * with a retry), and the history panels wait on their own while the hourly table is built.
 */
function OpenInterestBody() {
  useTopOnViewSwitch();
  const view = usePanelView();
  const read: OiRead = useReadState(usePerpsOi());
  const [selection, setSelection] = useState<HistorySelection>(DEFAULT_SELECTION);
  const select = useCallback((change: Partial<HistorySelection>) => setSelection((current) => ({ ...current, ...change })), []);
  const hook = usePerpsOiScopeHistory(selection.scope, selection.hours);
  // Only an answer for this perimeter and window counts while a new one loads.
  const history = useMatchedReadState(hook, (answer) => answer.scope === selection.scope && answer.hours === selection.hours);
  const answer = read.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? newestRead(answer) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  const caps: BoardPanel = { key: "caps", kind: "table", node: <PhoneFold title="Open interest caps" summary="Markets closest to their cap"><CapsPanel read={read} /></PhoneFold> };
  const pressure = <PhoneFold title="Cap pressure" summary="HIP-3 markets by share of their cap used"><PressurePanel read={read} /></PhoneFold>;
  // While the backend does not read the DEX ceilings, the panel is not drawn.
  const limits = limitsNotRead(read.data) ? null : <PhoneFold title="DEX caps" summary="Open interest against the cap of each DEX"><LimitsPanel read={read} /></PhoneFold>;
  // In All the two small panels stand in one column beside the caps; in Charts and in Tables each takes its own place.
  const side: BoardPanel[] =
    view === "both"
      ? [
          {
            key: "pressure",
            kind: "table",
            node: (
              <div className="flex min-w-0 flex-col gap-[var(--page-gut)] [&>*]:flex-1">
                {pressure}
                {limits}
              </div>
            ),
          },
        ]
      : [{ key: "pressure", kind: "table", size: "medium", node: pressure }, ...(limits ? [{ key: "limits", kind: "table" as const, size: "medium" as const, node: limits }] : [])];

  const rows: BoardRow[] = [
    { variant: "full", panels: [{ key: "ribbon", kind: "figures", node: <RibbonPanel read={read} /> }] },
    // Stretched: History's chart takes the height Concentration gives the row.
    {
      variant: "main-side",
      panels: [
        { key: "history", kind: "chart", size: "wide", node: <PhoneFold title="History" summary="Open interest and turnover, hourly"><HistoryPanel read={history} ribbon={answer?.ribbon.data ?? null} selection={selection} onSelect={select} /></PhoneFold> },
        { key: "concentration", kind: "table", node: <PhoneFold title="Concentration" summary="How much the largest markets hold"><ConcentrationPanel read={read} /></PhoneFold> },
      ],
    },
    // It owns two reads: they are asked for when its place comes on screen, and never in Tables.
    { variant: "full", panels: [{ key: "hip3-share", kind: "chart", size: "wide", node: <PhoneFold title="HIP-3 share of open interest" summary="HIP-3 part of the open interest, hourly over 7 days"><WhenVisible height={420} margin={0}><Hip3SharePanel /></WhenVisible></PhoneFold> }] },
    // Not drawn for a backend that does not send the block.
    { variant: "full", panels: !answer || answer.split ? [{ key: "split", kind: "table", node: <PhoneFold title="Positions or price" summary="Is open interest moving by positions or by price"><SplitPanel read={read} /></PhoneFold> }] : [] },
    { variant: "full", panels: [{ key: "movers", kind: "table", node: <PhoneFold title="Moves" summary="Largest rises and falls over 24 hours"><MoversPanel read={read} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "markets", kind: "table", node: <PhoneFold title="Open interest by market" summary="Every market, its open interest and its changes"><MarketsPanel read={read} /></PhoneFold> }] },
    {
      variant: "halves",
      align: "start",
      panels: [
        { key: "dex", kind: "table", node: <PhoneFold title="By DEX" summary="Open interest of each DEX"><DexPanel read={read} /></PhoneFold> },
        { key: "category", kind: "table", node: <PhoneFold title="By category" summary="Open interest of each category"><CategoryPanel read={read} /></PhoneFold> },
      ],
    },
    { variant: "full", panels: [{ key: "turnover", kind: "chart", size: "wide", node: <PhoneFold title="Turnover by category" summary="24 hour volume over open interest, market by market"><TurnoverPanel read={read} /></PhoneFold> }] },
    { variant: "main-side", align: "start", panels: [caps, ...side] },
  ];

  return (
    <OiHistoryProvider>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/open-interest" />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
          <Faq items={OI_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {answer ? <OpenInterestReport data={answer} history={history.data} onRetry={read.refetch} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText="Reading the figures" />}
        </PanelStack>
      </ReportOnly>
    </OiHistoryProvider>
  );
}

/** The page of `/perpetuals/open-interest`: the Open interest tab, in a view mode the server read from the address. */
export function PerpetualsOpenInterestPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <OpenInterestBody />
    </ViewModeProvider>
  );
}
