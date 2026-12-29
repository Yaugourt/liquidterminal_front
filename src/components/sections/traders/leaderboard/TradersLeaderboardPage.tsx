"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useTradersLeaderboard, type Block, type LeaderboardQuery } from "@/services/traders";
import { useTradersWinRate } from "@/services/traders/win-rate";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { WhenVisible } from "../../perpetuals/shared/checkup/WhenVisible";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { countText, stampText } from "../shared/labels";
import { LEADERBOARD_FAQ } from "./faq";
import { DEFAULT_QUERY, nextQuery, STEP_PHONE, STEP_SCREEN } from "./model";
import { LeaderboardPanel } from "./panels/LeaderboardPanel";
import { RankingGlancePanel } from "./panels/RankingGlancePanel";
import { ResultOriginPanel } from "./panels/ResultOriginPanel";
import { StayingPanel } from "./panels/StayingPanel";
import { WinRatePanel } from "./panels/WinRatePanel";
import { LeaderboardReport } from "./report/LeaderboardReport";

const TRADERS = HL_SECTIONS.find((section) => section.id === "traders");

/** The latest read time among the blocks of the answer. */
const readTo = (blocks: ReadonlyArray<Block<unknown>>) => blocks.reduce<number | null>((max, block) => (block.readAt !== null && (max === null || block.readAt > max) ? block.readAt : max), null);

/**
 * The Traders Leaderboard. One read per choice (`/traders/leaderboard`, again every 60 s, a 304 when nothing changed)
 * feeds the glance, the table and the staying panel; the glance and the table follow the same window. On a phone the
 * glance comes first, the table is open with 10 rows at a time, the staying panel is folded.
 */
function LeaderboardBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const step = phone ? STEP_PHONE : STEP_SCREEN;
  const [query, setQuery] = useState<LeaderboardQuery>(DEFAULT_QUERY);
  // A phone asks 10 rows at a time: the first step of a choice is 10, not 25.
  const effective = phone && query.limit === STEP_SCREEN ? { ...query, limit: STEP_PHONE } : query;
  const hook = useTradersLeaderboard(effective);
  const read = useReadState(hook);
  const winRate = useReadState(useTradersWinRate());
  const data = read.data;
  const to = data ? readTo([data.glance, data.table, data.staying]) : null;
  const onQuery = useCallback((change: Partial<LeaderboardQuery>) => setQuery((current) => nextQuery(current, change, step)), [step]);

  useReportReadTime(to);
  const section = TRADERS ? rebuiltGroup(TRADERS) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const isLine = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const node = (name: string, block: Block<unknown> | undefined, panel: ReactNode) => (isLine(block) ? <BlockLine name={name} block={block} onRetry={retry} /> : <PanelRow>{panel}</PanelRow>);
  const staying = data?.staying.data ?? null;
  const often = winRate.data?.block.data?.often ?? null;
  const ranked = data?.table.data?.rows ?? [];
  const origin = <ResultOriginPanel accounts={ranked} source={effective.source} window={effective.window} phone={phone} />;
  const weekMonth = staying?.pairs.find((pair) => pair.a === "week" && pair.b === "month") ?? null;

  return (
    <>
      <SectionHeader section={section} title="Traders" photo={PERPETUALS_PHOTO} activeHref="/traders/leaderboard" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="The leaderboard could not be read" action={{ label: "Retry", onClick: retry }}>
              The ranking did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <>
              {node("The ranking at a glance", data?.glance, <RankingGlancePanel read={read} />)}
              {node("The leaderboard", data?.table, <LeaderboardPanel read={read} query={effective} onQuery={onQuery} step={step} phone={phone} />)}
              {ranked.length > 0 &&
                (phone ? (
                  <PhoneFold title="Where the result came from" summary="Perps or what they hold, first 5 of the table">
                    {origin}
                  </PhoneFold>
                ) : (
                  <WhenVisible height={420} margin={200}>
                    <PanelRow>{origin}</PanelRow>
                  </WhenVisible>
                ))}
              {phone && !isLine(data?.staying) ? (
                <PhoneFold title="Staying at the top" summary={staying && weekMonth ? `${countText(weekMonth.count)} of ${staying.top} in both week and month` : "The largest gains across windows"}>
                  <StayingPanel read={read} />
                </PhoneFold>
              ) : (
                node("Staying at the top", data?.staying, <StayingPanel read={read} />)
              )}
              {phone ? (
                <PhoneFold title="Winning often against earning" summary={often && often.traders > 0 ? `${often.gained} of the ${often.traders} that win most of their trades earned` : "Win rate against result, 24 hours"}>
                  <WinRatePanel read={winRate} phone />
                </PhoneFold>
              ) : (
                <PanelRow>
                  <WinRatePanel read={winRate} phone={false} />
                </PanelRow>
              )}
            </>
          )}
          {to && <p className="px-1 text-[12px] leading-4 text-text-secondary">{`Data read up to ${stampText(to)}. Each panel gives its own read time.`}</p>}
          <Faq items={LEADERBOARD_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data && to ? <LeaderboardReport data={data} winRate={winRate.data?.block ?? null} readAt={to} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the ranking" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/traders/leaderboard`, in a view mode the server read from the address. */
export function TradersLeaderboardPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <LeaderboardBody />
    </ViewModeProvider>
  );
}
