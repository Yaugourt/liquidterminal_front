"use client";

import { useCallback, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { usePerpsPositioning, usePerpsPositioningHip3Leaderboard, usePerpsPositioningLeaderboard, type PerpsPositioning, type PerpsPositioningHip3Leaderboard, type PerpsPositioningLeaderboard, type PositioningHours } from "@/services/perps";
import { useMatchedReadState, useReadState } from "../shared/read";
import { ReportWaiting } from "../shared/report-parts";
import { useTopOnViewSwitch } from "../shared/useTopOnViewSwitch";
import { POSITIONING_FAQ } from "./faq";
import { PositioningHistoryProvider } from "./history/PositioningHistoryProvider";
import { DEFAULT_HOURS, oldestRead } from "./model";
import { CohortPanel } from "./panels/CohortPanel";
import { Hip3Panel } from "./panels/Hip3Panel";
import { HistoryPanel } from "./panels/HistoryPanel";
import { DEFAULT_SELECTION, LeaderboardPanel, type RankingSelection } from "./panels/LeaderboardPanel";
import { LeanPanel } from "./panels/LeanPanel";
import { MarketsPanel } from "./panels/MarketsPanel";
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

  const [selection, setSelection] = useState<RankingSelection>(DEFAULT_SELECTION);
  const select = useCallback((change: Partial<RankingSelection>) => setSelection((current) => ({ ...current, ...change })), []);
  const leaderboardHook = usePerpsPositioningLeaderboard(selection.window, selection.by);
  const leaderboard = useRankingRead(leaderboardHook, (answer: PerpsPositioningLeaderboard) => answer.window === selection.window && answer.by === selection.by, `${selection.window}:${selection.by}`);
  const hip3Hook = usePerpsPositioningHip3Leaderboard();
  const hip3 = useRankingRead(hip3Hook, (answer: PerpsPositioningHip3Leaderboard) => answer !== null, "hip3");

  const answer = live.data;
  // The top bar says how old the page is: its oldest figure.
  useReportReadTime(answer ? oldestRead(answer) : null);
  const section = PERPETUALS ? rebuiltGroup(PERPETUALS) : undefined;
  if (!section) return null;

  return (
    <PositioningHistoryProvider>
      <SectionHeader section={section} title="Perpetuals" photo={PERPETUALS_PHOTO} activeHref="/perpetuals/positioning" />
      <ScreenOnly>
        <PanelStack>
          <PanelRow variant="full">
            <RibbonPanel read={live} />
          </PanelRow>
          <PanelRow variant="main-side">
            <HistoryPanel read={history} hours={hours} onHours={setHours} />
            <LeanPanel read={live} />
          </PanelRow>
          <PanelRow variant="full">
            <MarketsPanel read={live} />
          </PanelRow>
          <PanelRow variant="full">
            <CohortPanel read={live} />
          </PanelRow>
          <PanelRow variant="full">
            <LeaderboardPanel read={leaderboard} selection={selection} onSelect={select} />
          </PanelRow>
          <PanelRow variant="full">
            <Hip3Panel read={hip3} />
          </PanelRow>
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
export function PerpetualsPositioningPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <PositioningBody />
    </ViewModeProvider>
  );
}
