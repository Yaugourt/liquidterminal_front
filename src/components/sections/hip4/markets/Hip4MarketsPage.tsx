"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, useViewMode, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { CONTRACT_MISMATCH, HIP4_MARKETS_DEFAULT_QUERY, hip4MarketsKey, useHip4Markets, type Block, type Hip4Markets, type Hip4MarketsQuery } from "@/services/hip4";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { searchOf } from "../settled/model";
import { MissingLine } from "../shared/MissingLine";
import { collateralDays } from "./charts-model";
import { HIP4_MARKETS_FAQ } from "./faq";
import { marketsText } from "./labels";
import { newestReadAt, NO_FILTERS, scheduleFacts } from "./model";
import { ClosingDaysPanel } from "./panels/ClosingDaysPanel";
import { CollateralPanel } from "./panels/CollateralPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { LaddersPanel } from "./panels/LaddersPanel";
import { LadderTablePanel } from "./panels/LadderTablePanel";
import { MarketsTablePanel } from "./panels/MarketsTablePanel";
import { OddsPanel } from "./panels/OddsPanel";
import { SchedulePanel } from "./panels/SchedulePanel";
import { StrikesPanel } from "./panels/StrikesPanel";
import { useMarketsTabRead } from "./read";
import { Hip4MarketsReport } from "./report/Hip4MarketsReport";

const HIP4 = HL_SECTIONS.find((section) => section.id === "hip4");

/** A search is asked once the typing stops this long. */
const SEARCH_DELAY_MS = 300;

/** The summary line a phone shows on a collapsed panel. */
function summaries(answer: Hip4Markets | null) {
  const days = answer?.schedule.data?.days ?? null;
  const listed = answer?.glance.data?.marketsOpen.total ?? null;
  const ladders = answer?.odds.data?.rows.length ?? 0;
  return {
    schedule: days ? `${marketsText(scheduleFacts(days).within)} close in ${days.length} days` : "Per UTC day, by category",
    ladders: ladders ? `Even odds on ${ladders} ${ladders === 1 ? "ladder" : "ladders"}` : "Even odds, ladder by ladder",
    list: listed === null ? "Search, filters, sort" : `${marketsText(listed)}: search, filter, sort`,
  };
}

/**
 * The HIP-4 Markets tab. One read of `/hip4/markets`, every 60 s, whose filters, sort and page shape the list alone: the
 * other panels keep the last answer while another page is read. The Report is about every market, so it reads the route
 * with no parameter: switching to it with a filter set is one read. On a phone the ribbon comes first and every other
 * panel is folded. In Charts the ladders stand side by side in the place of the one ladder and its menus. The closing days
 * in figures are in Tables only: the other two views draw them.
 */
function MarketsBody() {
  useTopOnViewSwitch();
  const report = useViewMode() === "report";
  const view = usePanelView();
  const [asset, setAsset] = useState<string | null>(null);
  const [ladderKey, setLadderKey] = useState<string | null>(null);
  const [query, setQuery] = useState<Hip4MarketsQuery>(HIP4_MARKETS_DEFAULT_QUERY);
  const [text, setText] = useState("");

  useEffect(() => {
    const q = searchOf(text);
    const timer = setTimeout(() => setQuery((current) => (current.q === q ? current : { ...current, q, page: 1 })), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const onQuery = useCallback((patch: Partial<Hip4MarketsQuery>) => setQuery((current) => ({ ...current, ...patch, page: 1 })), []);
  const onPage = useCallback((page: number) => setQuery((current) => ({ ...current, page })), []);
  const onClear = useCallback(() => {
    setText("");
    setQuery((current) => ({ ...current, ...NO_FILTERS, page: 1 }));
  }, []);

  const asked = report ? HIP4_MARKETS_DEFAULT_QUERY : query;
  const hook = useHip4Markets(asked);
  const { last, refetch } = hook;
  const read = useMarketsTabRead(hook);

  useReportReadTime(newestReadAt(last));
  const section = HIP4 ? rebuiltGroup(HIP4) : undefined;
  if (!section) return null;

  const failed = last === null && hook.error !== null && !hook.isLoading;
  const nothing = last?.glance.data?.marketsOpen.total === 0;
  const summary = summaries(last);
  const missing = (block: Block<unknown> | undefined) => block !== undefined && block.data === null;
  const unfiltered = hook.data?.key === hip4MarketsKey(HIP4_MARKETS_DEFAULT_QUERY) && hook.data.known ? hook.data.answer : null;

  /** A fold on a phone; on a wider screen the panel as it is. */
  const fold = (title: string, summaryText: string, node: ReactNode) => (
    <PhoneFold title={title} summary={summaryText}>
      {node}
    </PhoneFold>
  );
  /** A panel under its block: the line that stands in when the block was not read. */
  const under = (block: Block<unknown> | undefined, name: string, node: ReactNode) => (missing(block) ? <MissingLine name={name} block={block} onRetry={refetch} /> : node);

  const schedule = last?.schedule.data ?? null;
  const ladders = last?.odds.data?.rows ?? [];
  const mismatch = last?.odds.reasons.includes(CONTRACT_MISMATCH) ?? false;
  const choice = {
    asset,
    id: ladderKey,
    onAsset: setAsset,
    onId: setLadderKey,
  };
  const side = view === "charts";

  const charts: BoardPanel[] = [
    { key: "schedule", kind: "chart", node: under(last?.schedule, "The closing schedule", fold("Closing schedule", summary.schedule, <SchedulePanel read={read} />)) },
    // An older back sends no collateral by day: no panel then.
    ...(schedule && collateralDays(schedule.days)
      ? [{ key: "collateral", kind: "chart" as const, node: fold("Collateral by closing day", "USDC locked, by the day a market closes", <CollateralPanel read={read} />) }]
      : []),
    // An answer from before the odds block has none, and nothing is missing then.
    ...(mismatch
      ? []
      : [
          {
            key: side ? "ladders" : "odds",
            kind: "chart" as const,
            size: "wide" as const,
            node: under(
              last?.odds,
              "The odds by strike",
              fold("Odds by strike", "Where the quotes put a price at the close", side ? <LaddersPanel read={read} /> : <OddsPanel read={read} choice={choice} />)
            ),
          },
        ]),
    ...(!mismatch && ladders.length > 0
      ? [{ key: "strikes", kind: "chart" as const, node: fold("Contracts by strike", "Where on the ladder the contracts trade", <StrikesPanel read={read} choice={choice} own={side} />) }]
      : []),
  ];

  const days: BoardPanel[] =
    view === "tables" && !missing(last?.schedule) ? [{ key: "days", kind: "table", size: "medium", node: fold("Closing days", summary.schedule, <ClosingDaysPanel read={read} />) }] : [];
  // As the strikes chart beside it, the ladders table is there only when a ladder is.
  const ladderTable: BoardPanel[] =
    !mismatch && ladders.length > 0 ? [{ key: "ladder-table", kind: "table", size: "medium", node: fold("Price ladders", summary.ladders, <LadderTablePanel read={read} />) }] : [];
  const strikes = charts.filter((panel) => panel.key === "strikes");

  // One panel a row in All, in the order of the page, but the strikes chart and the ladders table side by side.
  const one = (panel: BoardPanel): BoardRow => ({ panels: [panel] });
  const rows: BoardRow[] = [
    one({ key: "glance", kind: "figures", node: missing(last?.glance) ? <MissingLine name="The glance figures" plural block={last?.glance} onRetry={refetch} /> : <GlancePanel read={read} /> }),
    ...charts.filter((panel) => panel.key !== "strikes").map(one),
    ...days.map(one),
    { variant: "halves", panels: [...strikes, ...ladderTable] },
    one({
      key: "list",
      kind: "table",
      node: fold("All markets", summary.list, <MarketsTablePanel read={hook} query={query} onQuery={onQuery} onPage={onPage} text={text} onText={setText} onClear={onClear} />),
    }),
  ];

  return (
    <>
      <SectionHeader section={section} title="HIP-4" photo={PERPETUALS_PHOTO} activeHref="/hip4/markets" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="The markets could not be read" action={{ label: "Retry", onClick: refetch }}>
              The figures did not come back. They are asked again by themselves.
            </StatusLine>
          ) : nothing ? (
            <StatusLine title="No market is open">A market appears here as soon as Hyperliquid lists one.</StatusLine>
          ) : (
            <PanelBoard rows={rows} />
          )}
          <Faq items={HIP4_MARKETS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          {unfiltered ? (
            <Hip4MarketsReport answer={unfiltered} onRetry={refetch} />
          ) : (
            <ReportWaiting failed={hook.error !== null && !hook.isLoading} onRetry={refetch} loadingText="Reading the markets" />
          )}
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip4/markets`: the Markets tab of the HIP-4 section, in the view the server read from the address. */
export function Hip4MarketsPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <MarketsBody />
    </ViewModeProvider>
  );
}
