"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelKind, PanelView } from "@/components/socle/panel-view";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useHip3Dex, type Hip3DexPage as DexPage } from "@/services/hip3";
import { ReadsProvider, useReportedRead } from "../../perpetuals/market/reads";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { WhenVisible } from "../../perpetuals/shared/checkup/WhenVisible";
import { useReadState } from "../../perpetuals/shared/read";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { BlockLine } from "../shared/BlockLine";
import { pctText } from "../shared/labels";
import { concentration, marketLanes } from "./charts-model";
import { DexBar } from "./DexBar";
import { HIP3_DEX_FAQ } from "./faq";
import { newestReadAt } from "./model";
import { CapsPanel } from "./panels/CapsPanel";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { EventsPanel } from "./panels/EventsPanel";
import { HistoryPanel } from "./panels/HistoryPanel";
import { FundingDotsPanel, GapDotsPanel } from "./panels/MarketDotsPanel";
import { MarketsPanel } from "./panels/MarketsPanel";
import { OraclePanel } from "./panels/OraclePanel";
import { RegistrationsPanel } from "./panels/RegistrationsPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { SettingsPanel } from "./panels/SettingsPanel";
import { TradersPanel } from "./panels/TradersPanel";
import { Hip3DexReport } from "./report/Hip3DexReport";

const HIP3 = HL_SECTIONS.find((section) => section.id === "hip3");

/** Two panels sit side by side from this width; under it each has the whole row, as the market page of Perpetuals does. */
const PAIR_FROM = 1400;

/** Height a lazy panel's place keeps until it is near the screen: about what the panel is, so the page does not jump. */
const HEIGHT = { history: 420, traders: 420, events: 330, registrations: 360 } as const;

/** What a phone shows on a collapsed panel (one short line of figures). */
function summaries(page: DexPage | null) {
  const markets = page?.markets.data?.rows ?? [];
  const live = markets.filter((row) => row.status === "live").length;
  const fullest = page?.caps.data?.marketCaps.fullest ?? null;
  const oracle = page?.oracle.data ?? null;
  const roles = page?.roles.data ?? null;
  return {
    history: "Daily volume and open interest",
    caps: fullest ? `${fullest.market.slice(fullest.market.indexOf(":") + 1)} at ${pctText(fullest.usedPct / 100)} of its cap` : "Markets nearest their cap",
    markets: markets.length > 0 ? `${formatCount(live)} of ${formatCount(markets.length)} live` : "Every market of the DEX",
    oracle: oracle && oracle.weighted.head !== null ? `${oracle.weighted.head.toFixed(1)} bp from the oracle` : "Mark against oracle",
    traders: "Volume, fees and result",
    settings: roles ? `${formatCount(roles.subDeployers.length)} sub-deployers` : "Fee scale, caps and roles",
    events: "What changed on the DEX",
    registrations: "Every attempt to register a market",
  };
}

/**
 * The page of one HIP-3 DEX. One read (`/hip3/dexs/<dex>`, every 60 s while mounted, a 304 when nothing changed) feeds the
 * ribbon, the caps, the markets, the oracle gap, the charts of the markets, the settings and roles and the Report. The history, the top traders, the
 * journal of changes and the registrations read their own route, only when their place nears the screen (a phone asks
 * when a panel is opened); the history is read again when a window is picked, never on a timer. A block that cannot be
 * read is one line, not an empty box, and a DEX the registry does not list is one line and reads nothing else.
 */
function Hip3DexBody({ dex }: { dex: string }) {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const paired = useMinWidth(PAIR_FROM);
  const hook = useHip3Dex(dex);
  const raw = useReadState(hook);
  const page = raw.data?.known ? raw.data.page : null;
  const unknown = raw.data !== null && !raw.data.known;
  const read = useMemo(() => ({ ...raw, data: page }), [raw, page]);
  const [lines, setLines] = useState({ history: false, traders: false });
  const onHistoryLine = useCallback((value: boolean) => setLines((current) => (current.history === value ? current : { ...current, history: value })), []);
  const onTradersLine = useCallback((value: boolean) => setLines((current) => (current.traders === value ? current : { ...current, traders: value })), []);
  useReportedRead("page", page ? newestReadAt(page) : null);

  const section = HIP3 ? rebuiltGroup(HIP3) : undefined;
  if (!section) return null;
  const header = <SectionHeader section={section} title="HIP-3" photo={PERPETUALS_PHOTO} activeHref="/hip3/dexs" />;

  if (unknown) {
    return (
      <>
        {header}
        <DexBar code={dex} identity={null} />
        <PanelStack>
          <StatusLine title="Unknown DEX">
            {`${dex} is not a HIP-3 DEX of the registry. `}
            <Link href="/hip3/dexs" className="focus-ring rounded-[2px] text-text-primary underline underline-offset-2">
              Open the DEXs tab
            </Link>
            {", or switch DEX, to find the one you want."}
          </StatusLine>
        </PanelStack>
      </>
    );
  }
  if (page === null) {
    const failed = raw.hasError && !raw.isLoading;
    return (
      <>
        {header}
        <DexBar code={dex} identity={null} />
        <PanelStack>
          {failed ? (
            <StatusLine title="The DEX could not be read" action={{ label: "Retry", onClick: raw.refetch }}>
              The page of this DEX did not come back.
            </StatusLine>
          ) : (
            <PanelRow variant="full">
              <RibbonPanel read={read} />
            </PanelRow>
          )}
        </PanelStack>
      </>
    );
  }

  const retry = raw.refetch;
  const identity = page.identity.data;
  const halted = identity?.status === "halted";
  const code = identity?.dex ?? dex;
  const summary = summaries(page);
  const ribbonLine = page.ribbon.data === null || identity === null;
  const capsData = page.caps.data;
  const capsLine = capsData === null || (capsData.dex === null && capsData.marketCaps.nearest.length === 0 && capsData.marketCaps.liveWithCap === 0);
  const marketsRows = page.markets.data?.rows ?? [];
  const marketsLine = page.markets.data === null || marketsRows.length === 0;
  const oracleData = page.oracle.data;
  const oracleLine = oracleData === null || oracleData.markets === 0;
  const settingsLine = page.settings.data === null && page.roles.data === null;

  const ribbonNode = ribbonLine ? <BlockLine name="This DEX's figures" block={page.ribbon} onRetry={retry} /> : <RibbonPanel read={read} />;
  const capsNode = capsLine ? (
    capsData === null ? <BlockLine name="The caps" block={page.caps} onRetry={retry} /> : <StatusLine title="No cap to show">{`${code} has no open interest cap read and no live market with a cap of its own.`}</StatusLine>
  ) : (
    <CapsPanel read={read} dex={code} />
  );
  const marketsNode = marketsLine ? (
    page.markets.data === null ? <BlockLine name="The markets" block={page.markets} onRetry={retry} /> : <StatusLine title="No market listed">{`${code} has no market listed.`}</StatusLine>
  ) : (
    <MarketsPanel read={read} dex={code} />
  );
  const oracleNode = oracleLine ? (
    oracleData === null ? <BlockLine name="The gap to the oracle" block={page.oracle} onRetry={retry} /> : <StatusLine title="No gap to the oracle">{`${code} has no live market, so there is no mark to compare with an oracle price.`}</StatusLine>
  ) : (
    <OraclePanel read={read} dex={code} />
  );
  const settingsNode = settingsLine ? <BlockLine name="The settings and roles" block={page.settings} onRetry={retry} /> : <SettingsPanel read={read} dex={code} />;
  const historyNode = <HistoryPanel dex={code} halted={halted} onLine={onHistoryLine} />;
  const tradersNode = <TradersPanel dex={code} onLine={onTradersLine} />;
  const eventsNode = <EventsPanel dex={code} />;
  const registrationsNode = <RegistrationsPanel dex={code} />;

  // The three charts of the markets: each is drawn from 5 live markets with the figure it needs.
  const gapDrawn = marketLanes(marketsRows, "gapBp") !== null;
  const fundingDrawn = marketLanes(marketsRows, "fundingYr") !== null;
  const ranks = concentration(marketsRows);

  /** A lazy panel reads when its place nears the screen; a phone reads when the panel is opened. */
  const lazy = (node: ReactNode, height: number) => (phone ? node : <WhenVisible height={height}>{node}</WhenVisible>);
  /** A panel of the board: a phone folds it under its summary, a line is shown as it is. */
  const panel = (key: string, kind: PanelKind, title: string, summaryText: string, node: ReactNode, line = false, size?: BoardPanel["size"]): BoardPanel => ({
    key,
    kind,
    size,
    node: line ? (
      node
    ) : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    ),
  });
  /** Two panels in one row, or one a row on a phone, whose panels are folded. */
  const together = (panels: BoardPanel[], variant: BoardRow["variant"]): BoardRow[] => (panels.length === 0 ? [] : phone ? panels.map((one) => ({ panels: [one] })) : [{ variant, align: "start", panels }]);

  const dots = [
    ...(gapDrawn ? [panel("gap-markets", "chart", "Oracle gap, every market", "A dot a live market, by category", <GapDotsPanel read={read} dex={code} />)] : []),
    ...(fundingDrawn ? [panel("funding-markets", "chart", "Funding, every market", "A dot a live market, by category", <FundingDotsPanel read={read} dex={code} />)] : []),
  ];

  const rows: BoardRow[] = [
    { panels: [{ key: "ribbon", kind: "figures", node: ribbonNode }] },
    // One row whatever the layout: a lazy panel that changes row would be unmounted, lose its read and wait for the screen again.
    ...together(
      [panel("history", "chart", "History", summary.history, lazy(historyNode, HEIGHT.history), false, "wide"), panel("caps", "table", "Nearest their cap", summary.caps, capsNode, capsLine, "medium")],
      lines.history || capsLine ? "full" : "main-side"
    ),
    { panels: [panel("markets", "table", "Markets", summary.markets, marketsNode, marketsLine)] },
    ...together(
      [panel("oracle", "table", "Gap to the oracle", summary.oracle, oracleNode, oracleLine, "medium"), panel("traders", "table", "Top traders", summary.traders, lazy(tradersNode, HEIGHT.traders))],
      oracleLine || lines.traders || !paired ? "full" : "halves"
    ),
    ...together(dots, dots.length === 2 ? "halves" : "full"),
    ...(ranks ? [{ panels: [panel("concentration", "chart", "Concentration", ranks.volume.half === 1 ? "1 market makes half of the volume" : `${formatCount(ranks.volume.half)} markets make half of the volume`, <ConcentrationPanel read={read} dex={code} />, false, "wide")] }] : []),
    { panels: [panel("settings", "table", "Settings and roles", summary.settings, settingsNode, settingsLine)] },
    { panels: [panel("events", "table", "Changes", summary.events, lazy(eventsNode, HEIGHT.events))] },
    { panels: [panel("registrations", "table", "Registrations", summary.registrations, lazy(registrationsNode, HEIGHT.registrations))] },
  ];

  return (
    <>
      {header}
      <DexBar code={dex} identity={identity} />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
          <Faq items={HIP3_DEX_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>
          <Hip3DexReport page={page} dex={code} onRetry={retry} />
        </PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip3/dexs/<dex>`: one DEX of the HIP-3 section, under its DEXs tab, in a view mode the server read from the address. */
export function Hip3DexPage({ dex, initialView, initialShow }: { dex: string; initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <ReadsProvider>
        {/* Keyed by the code: another DEX is a fresh page, never the old figures under a new name. */}
        <Hip3DexBody key={dex.toLowerCase()} dex={dex} />
      </ReadsProvider>
    </ViewModeProvider>
  );
}
