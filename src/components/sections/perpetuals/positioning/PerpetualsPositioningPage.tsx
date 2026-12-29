"use client";

import { useCallback, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import { PanelStack } from "@/components/socle/PanelRow";
import type { PanelView } from "@/components/socle/panel-view";
import { usePanelShows } from "@/components/socle/PanelView";
import { PhoneFold } from "../shared/checkup/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, useViewMode, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsPositioning, usePerpsPositioningHip3Leaderboard, usePerpsPositioningLeaderboard, type PerpsPositioning, type PerpsPositioningHip3Leaderboard, type PerpsPositioningLeaderboard, type PositioningHours } from "@/services/perps";
import { useMatchedReadState, useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { POSITIONING_FAQ } from "./faq";
import { PositioningHistoryProvider } from "./history/PositioningHistoryProvider";
import { DEFAULT_HOURS, newestRead } from "./model";
import { BookPanel } from "./panels/BookPanel";
import { CohortPanel } from "./panels/CohortPanel";
import { Hip3Panel } from "./panels/Hip3Panel";
import { HistoryPanel } from "./panels/HistoryPanel";
import { DEFAULT_SELECTION, LeaderboardPanel, type RankingSelection } from "./panels/LeaderboardPanel";
import { LeanPanel } from "./panels/LeanPanel";
import { MarketsPanel } from "./panels/MarketsPanel";
import { MemberLeanPanel } from "./panels/MemberLeanPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { PositioningReport } from "./report/PositioningReport";
import { useRankingRead, type PositioningRead } from "./usePositioningPanel";

const PERPETUALS = HL_SECTIONS.find((section) => section.id === "perpetuals");

/**
 * The Positioning tab of the Perpetuals section. Four reads are made here and handed to the Screen view and to the
 * Report, so switching view never reads again: the cohort's book for the window the visitor chose
 * (`/perps/positioning`), the leaderboard for the window and ranking they chose, and the HIP-3 leaderboard, each on
 * its own pace and with its own states. The two rankings are computed by the backend while someone watches: they
 * wait on their own and never hold the rest of the page. A coin's hourly history is asked for only when a visitor
 * opens one. Every figure is about the cohort of top traders, not about the market.
 */
function PositioningBody() {
  useTopOnViewSwitch();
  const [hours, setHours] = useState<PositioningHours>(DEFAULT_HOURS);
  const hook = usePerpsPositioning(hours);
  // The live panels keep the latest answer while another window loads; the net bias waits for its own window.
  const live: PositioningRead = useReadState(hook);
  const history: PositioningRead = useMatchedReadState(hook, (answer: PerpsPositioning) => answer.hours === hours);

  // The two rankings are tables, and chapters of the Report: Charts does not ask for them.
  const tablesShown = usePanelShows("table");
  const rankingsShown = useViewMode() === "report" || tablesShown;
  const [selection, setSelection] = useState<RankingSelection>(DEFAULT_SELECTION);
  const select = useCallback((change: Partial<RankingSelection>) => setSelection((current) => ({ ...current, ...change })), []);
  const leaderboardHook = usePerpsPositioningLeaderboard(selection.window, selection.by, rankingsShown);
  const leaderboard = useRankingRead(leaderboardHook, (answer: PerpsPositioningLeaderboard) => answer.window === selection.window && answer.by === selection.by, `${selection.window}:${selection.by}`);
  const hip3Hook = usePerpsPositioningHip3Leaderboard(rankingsShown);
  const hip3 = useRankingRead(hip3Hook, (answer: PerpsPositioningHip3Leaderboard) => answer !== null, "hip3");

  const answer = live.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? newestRead(answer) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  const rows: BoardRow[] = [
    { variant: "full", panels: [{ key: "ribbon", kind: "figures", node: <RibbonPanel read={live} /> }] },
    // Stretched: Net bias's chart takes the height the coins list gives the row.
    {
      variant: "main-side",
      panels: [
        { key: "history", kind: "chart", size: "wide", node: <PhoneFold title="Net bias" summary="Long share of the top traders, hourly"><HistoryPanel read={history} hours={hours} onHours={setHours} /></PhoneFold> },
        { key: "lean", kind: "table", size: "medium", node: <PhoneFold title="Net positions" summary="Coins the cohort is most net long and short"><LeanPanel read={live} /></PhoneFold> },
      ],
    },
    { variant: "full", panels: [{ key: "book", kind: "chart", size: "wide", node: <PhoneFold title="Size of the book" summary="What the top traders hold long and short, hourly"><BookPanel read={history} hours={hours} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "markets", kind: "table", node: <PhoneFold title="Long and short" summary="Long and short by coin, cohort only"><MarketsPanel read={live} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "cohort", kind: "table", node: <PhoneFold title="Top traders" summary="The wallets of the cohort"><CohortPanel read={live} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "member-lean", kind: "chart", size: "wide", node: <PhoneFold title="Lean of each top trader" summary="The long share of each wallet of the cohort"><MemberLeanPanel read={live} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "leaderboard", kind: "table", node: <PhoneFold title="Leaderboard" summary="The first 100 traders, all traders ranked"><LeaderboardPanel read={leaderboard} selection={selection} onSelect={select} /></PhoneFold> }] },
    { variant: "full", panels: [{ key: "hip3", kind: "table", node: <PhoneFold title="HIP-3 leaderboard" summary="The first 50 traders by volume on HIP-3"><Hip3Panel read={hip3} /></PhoneFold> }] },
  ];

  return (
    <PositioningHistoryProvider>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/positioning" />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
          <Faq items={POSITIONING_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {answer ? (
            <PositioningReport data={answer} ranking={leaderboard.data} hip3={hip3.data} onRetry={live.refetch} />
          ) : (
            <ReportWaiting failed={live.hasError && !live.isLoading} onRetry={live.refetch} loadingText="Reading the figures" />
          )}
        </PanelStack>
      </ReportOnly>
    </PositioningHistoryProvider>
  );
}

/** The page of `/perpetuals/positioning`: the Positioning tab, in a view mode the server read from the address. */
export function PerpetualsPositioningPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <PositioningBody />
    </ViewModeProvider>
  );
}
