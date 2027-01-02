"use client";

import { useCallback, useState } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard } from "@/components/socle/PanelBoard";
import { PanelStack } from "@/components/socle/PanelRow";
import type { PanelView } from "@/components/socle/panel-view";
import { useIsPhone } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { StatusLine } from "@/components/socle/StatusLine";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useTradersLeaderboard, type Block, type LeaderboardQuery } from "@/services/traders";
import { useTradersWinRate } from "@/services/traders/win-rate";
import { WhenVisible } from "../../perpetuals/shared/checkup/WhenVisible";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { lineFor, sectionRows } from "../shared/board";
import { countText, stampText, WINDOW_SHORT } from "../shared/labels";
import { LEADERBOARD_FAQ } from "./faq";
import { DEFAULT_QUERY, nextQuery, STEP_PHONE, STEP_SCREEN } from "./model";
import { LeaderboardPanel } from "./panels/LeaderboardPanel";
import { LossesPanel } from "./panels/LossesPanel";
import { RankingGlancePanel } from "./panels/RankingGlancePanel";
import { ResultDotsPanel } from "./panels/ResultDotsPanel";
import { ResultOriginPanel } from "./panels/ResultOriginPanel";
import { StayingPanel } from "./panels/StayingPanel";
import { WinRatePanel } from "./panels/WinRatePanel";
import { LeaderboardReport } from "./report/LeaderboardReport";

const TRADERS = HL_SECTIONS.find((section) => section.id === "traders");

/** The latest read time among the blocks of the answer. */
const readTo = (blocks: ReadonlyArray<Block<unknown>>) => blocks.reduce<number | null>((max, block) => (block.readAt !== null && (max === null || block.readAt > max) ? block.readAt : max), null);

const WHOLE = { id: "leaderboard", name: "The leaderboard" } as const;
const WIN_RATE = { id: "win-rate", name: "The win rate" } as const;

/**
 * The Traders Leaderboard. One read per choice (`/traders/leaderboard`, again every 60 s, a 304 when nothing changed)
 * feeds the glance, the table, the drawings of its rows and the staying panel; all follow the same choice. On a phone the
 * glance comes first, the table is open with 10 rows at a time, everything else is folded.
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
  const failed = data === null && read.hasError && !read.isLoading;
  const staying = data?.staying.data ?? null;
  const often = winRate.data?.block.data?.often ?? null;
  const ranked = data?.table.data?.rows ?? [];
  const weekMonth = staying?.pairs.find((pair) => pair.a === "week" && pair.b === "month") ?? null;
  const tableLine = lineFor(read, WHOLE, "table", "The leaderboard", data?.table);
  // The panels beside the table draw its rows: they take the source and the window of the answer, not of a choice on its way.
  const shown = data?.table.data ?? effective;
  const w = WINDOW_SHORT[shown.window];

  const rows = sectionRows([
    { variant: "full", panels: [{ key: "glance", kind: "figures", node: <RankingGlancePanel read={read} />, line: lineFor(read, WHOLE, "glance", "The ranking at a glance", data?.glance) }] },
    { variant: "full", panels: [{ key: "table", kind: "mixed", size: "wide", node: <LeaderboardPanel read={read} query={effective} onQuery={onQuery} step={step} phone={phone} />, line: tableLine }] },
    {
      variant: "halves",
      panels: [
        { key: "volume", kind: "chart", node: <ResultDotsPanel read={read} against="volume" />, line: tableLine, fold: { title: "Did they win by trading more?", summary: `Result against volume, ${w}` } },
        { key: "account", kind: "chart", node: <ResultDotsPanel read={read} against="account" />, line: tableLine, fold: { title: "Big account, or good trading?", summary: `Result against account value, ${w}` } },
      ],
    },
    {
      variant: "main-side",
      panels: [
        ranked.length > 0 && {
          key: "origin",
          kind: "mixed",
          size: "medium",
          // The panel asks Hyperliquid from the visitor's browser: only once its place is near the screen.
          node: (
            <WhenVisible height={420} margin={200}>
              <ResultOriginPanel accounts={ranked} source={shown.source} window={shown.window} phone={phone} />
            </WhenVisible>
          ),
          fold: { title: "Where the result came from", summary: "Perps or what they hold, first 5 of the table" },
        },
        {
          key: "staying",
          kind: "mixed",
          size: "small",
          node: <StayingPanel read={read} />,
          line: lineFor(read, WHOLE, "staying", "Staying at the top", data?.staying),
          fold: { title: "Do the same accounts stay on top?", summary: staying && weekMonth ? `${countText(weekMonth.count)} of ${staying.top} in both week and month` : "The largest gains across windows" },
        },
      ],
    },
    {
      variant: "full",
      panels: [
        {
          key: "win-rate",
          kind: "chart",
          node: <WinRatePanel read={winRate} phone={phone} />,
          line: lineFor(winRate, WIN_RATE, "block", WIN_RATE.name, winRate.data?.block),
          fold: { title: "Winning often against earning", summary: often && often.traders > 0 ? `${often.gained} of the ${often.traders} that win most of their trades earned` : "Win rate against result, 24 hours" },
        },
      ],
    },
    // The table above already lists the losses when that is its order.
    { variant: "full", panels: [effective.sort !== "losses" && ranked.length > 0 && { key: "losses", kind: "table", node: <LossesPanel window={effective.window} />, fold: { title: "The other end: the largest losses", summary: `Ten listed accounts, ${WINDOW_SHORT[effective.window]}` } }] },
  ]);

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
            <PanelBoard rows={rows} />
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
export function TradersLeaderboardPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <LeaderboardBody />
    </ViewModeProvider>
  );
}
