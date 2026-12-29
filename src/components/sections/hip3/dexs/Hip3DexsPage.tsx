"use client";

import { useMemo, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useHip3Dexs, type Block, type Hip3Dexs } from "@/services/hip3";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { WhenVisible } from "../../perpetuals/shared/checkup/WhenVisible";
import { useReadState } from "../../perpetuals/shared/read";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { BlockLine } from "../shared/BlockLine";
import { buildPalette } from "../shared/palette";
import { pctText } from "../shared/labels";
import { HIP3_DEXS_FAQ } from "./faq";
import { gapLanes, marketsAdded, volumeLanes } from "./charts-model";
import { activeDexes, colourOrder, deployerRows, stakeFigures, statusByDex } from "./model";
import { AddressesPanel } from "./panels/AddressesPanel";
import { GrowthPanel } from "./panels/GrowthPanel";
import { GapByDexPanel, VolumeByMarketPanel } from "./panels/LiveMarketsPanels";
import { MarketsAddedPanel } from "./panels/MarketsAddedPanel";
import { RegistryPanel } from "./panels/RegistryPanel";
import { RibbonPanel } from "./panels/RibbonPanel";
import { StakePanel } from "./panels/StakePanel";
import { TurnoverPanel } from "./panels/TurnoverPanel";
import { Hip3DexsReport } from "./report/Hip3DexsReport";
import { newestReadAt } from "./report/model";
import { hypeText } from "./labels";

const HIP3 = HL_SECTIONS.find((section) => section.id === "hip3");

/** Two panels sit side by side from this width; under it each has the whole row, as the market page of Perpetuals does. */
const PAIR_FROM = 1400;

/** Height the turnover panel keeps until it is near the screen and reads the history. */
const TURNOVER_HEIGHT = 420;

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: Hip3Dexs | null) {
  if (!data) return null;
  const rows = data.registry.data?.rows ?? [];
  const active = activeDexes(rows);
  const growth = data.growth.data;
  const stake = data.stake.data;
  const figures = stake ? stakeFigures(stake, deployerRows(stake, statusByDex(rows))) : null;
  const shared = data.addresses.data;
  return {
    dexs: active[0] && active[0].volumeShare !== null ? `${formatCount(active.length)} active, ${active[0].dex} ${pctText(active[0].volumeShare)} of volume` : `${formatCount(active.length)} active`,
    growth: growth ? `${formatCount(growth.total.growth.markets)} of ${formatCount(growth.total.growth.markets + growth.total.standard.markets)} live markets` : "Growth mode and fee scale",
    stake: figures ? `${formatCount(figures.met)} of ${formatCount(figures.deployers)} deployers at ${hypeText(figures.required)}` : "Stake by deployer",
    addresses: shared ? `${formatCount(shared.rows.length)} shared of ${formatCount(shared.distinct)}` : "Shared addresses",
  };
}

/**
 * The HIP-3 DEXs tab. One read (`/hip3/dexs`, every 60 s while mounted, a 304 when nothing changed) feeds every panel and
 * the Report, so switching view never reads again. A block the back could not read is one line, not an empty box, and
 * the row it was in gives its width to its neighbour. On a phone the registry ribbon comes first and every other panel
 * is folded. The turnover chart is the one panel with its own read (`/hip3/history`, once, when its place nears the screen).
 * The charts of every live market and of the markets added by month come from two blocks an older back does not send:
 * they are then left out.
 */
function Hip3DexsBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const paired = useMinWidth(PAIR_FROM);
  const hook = useHip3Dexs();
  const read = useReadState(hook);
  const data = read.data;
  const order = useMemo(() => (data?.registry.data ? colourOrder(data.registry.data.rows) : []), [data]);
  const palette = useMemo(() => buildPalette(order), [order]);
  const summary = summaries(data);

  useReportReadTime(data ? newestReadAt(data) : null);
  const section = HIP3 ? rebuiltGroup(HIP3) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const ribbonLine = lineOf(data?.ribbon);
  const registryRows = data?.registry.data?.rows ?? [];
  const registryLine = lineOf(data?.registry) || (data !== null && data.registry.data !== null && registryRows.length === 0);
  const growthLine = lineOf(data?.growth) || (data !== null && data.growth.data !== null && data.growth.data.rows.every((row) => row.status !== "active"));
  const stakeLine = lineOf(data?.stake) || (data !== null && data.stake.data !== null && data.stake.data.rows.length === 0);
  const addressesNone = data !== null && data.addresses.data !== null && data.addresses.data.rows.length === 0;
  const addressesLine = lineOf(data?.addresses) || addressesNone;
  const failed = data === null && read.hasError && !read.isLoading;

  const ribbonNode = ribbonLine ? <BlockLine name="The registry figures" block={data?.ribbon} onRetry={retry} /> : <RibbonPanel read={read} />;
  const registryNode = registryLine ? (
    data?.registry.data ? <StatusLine title="No DEX in the registry">No HIP-3 DEX is registered.</StatusLine> : <BlockLine name="The DEX registry" block={data?.registry} onRetry={retry} />
  ) : (
    <RegistryPanel read={read} palette={palette} />
  );
  const growthNode = growthLine ? (
    data?.growth.data ? <StatusLine title="No DEX is active">No HIP-3 DEX has a live market, so there is no growth mode to show.</StatusLine> : <BlockLine name="Growth mode" block={data?.growth} onRetry={retry} />
  ) : (
    <GrowthPanel read={read} palette={palette} />
  );
  const stakeNode = stakeLine ? (
    data?.stake.data ? <StatusLine title="No deployer in the registry">No deployer stake is on record.</StatusLine> : <BlockLine name="The deployers' stake" block={data?.stake} onRetry={retry} />
  ) : (
    <StakePanel read={read} />
  );
  const addressesNode = addressesNone ? (
    <StatusLine title="No shared address">Every address of the registry serves a single DEX.</StatusLine>
  ) : addressesLine ? (
    <BlockLine name="The shared addresses" block={data?.addresses} onRetry={retry} />
  ) : (
    <AddressesPanel read={read} />
  );
  /** A phone folds a panel under its summary; a line is shown as it is. */
  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  const turnoverNode = <TurnoverPanel order={order} />;

  // The blocks an older back does not send: nothing is drawn, not even a line. A block it could not read is one line.
  const live = data?.liveMarkets;
  const liveLine = lineOf(live);
  const gap = live?.data ? gapLanes(live.data.dexes) : null;
  const volume = live?.data ? volumeLanes(live.data.dexes) : null;
  const liveRows = liveLine
    ? [{ key: "live-line", kind: "chart" as const, node: <BlockLine name="The live markets" block={live} onRetry={retry} /> }]
    : [
        ...(gap ? [{ key: "gap-by-dex", kind: "chart" as const, node: folded("Oracle gap by DEX", `${formatCount(gap.above)} above, ${formatCount(gap.below)} below the oracle`, <GapByDexPanel read={read} />, false) }] : []),
        ...(volume ? [{ key: "volume-by-market", kind: "chart" as const, node: folded("Volume by market", `${formatCount(volume.drawn)} live markets, log scale`, <VolumeByMarketPanel read={read} />, false) }] : []),
      ];
  const months = data?.registrationsByMonth;
  const monthsLine = lineOf(months);
  const added = months?.data ? marketsAdded(months.data, order, months.readAt) : null;
  const addedRows = monthsLine
    ? [{ panels: [{ key: "added", kind: "chart" as const, size: "wide" as const, node: <BlockLine name="The markets added by month" block={months} onRetry={retry} /> }] }]
    : added
      ? [{ panels: [{ key: "added", kind: "chart" as const, size: "wide" as const, node: folded("Markets added", `${formatCount(added.total)} registered, by month`, <MarketsAddedPanel read={read} order={order} palette={palette} />, false) }] }]
      : [];

  const growthRow = { key: "growth", kind: "table" as const, node: folded("Growth mode", summary?.growth ?? "Growth mode and fee scale", growthNode, growthLine) };
  const stakeRow = { key: "stake", kind: "table" as const, size: "medium" as const, node: folded("Stake by deployer", summary?.stake ?? "Stake by deployer", stakeNode, stakeLine) };
  const rows: BoardRow[] = failed
    ? [
        {
          panels: [
            {
              key: "ribbon",
              kind: "figures",
              node: (
                <StatusLine title="The DEXs could not be read" action={{ label: "Retry", onClick: retry }}>
                  The registry did not come back.
                </StatusLine>
              ),
            },
          ],
        },
      ]
    : [
        { panels: [{ key: "ribbon", kind: "figures", node: ribbonNode }] },
        { panels: [{ key: "registry", kind: "table", node: folded("All DEXs", summary?.dexs ?? "Active DEXs", registryNode, registryLine) }] },
        {
          panels: [
            {
              key: "turnover",
              kind: "chart",
              size: "wide",
              // A phone mounts a folded panel when it is opened; elsewhere the history is read when the place nears the screen.
              node: folded("Turnover by DEX", "Volume over open interest, by day", phone ? turnoverNode : <WhenVisible height={TURNOVER_HEIGHT}>{turnoverNode}</WhenVisible>, false),
            },
          ],
        },
        ...(liveRows.length === 2 && paired ? [{ variant: "halves" as const, panels: liveRows }] : liveRows.map((panel) => ({ panels: [panel] }))),
        ...addedRows,
        ...(growthLine || stakeLine || !paired ? [{ panels: [growthRow] }, { panels: [stakeRow] }] : [{ variant: "halves" as const, align: "start" as const, panels: [growthRow, stakeRow] }]),
        { panels: [{ key: "addresses", kind: "table", node: folded("Shared addresses", summary?.addresses ?? "Shared addresses", addressesNode, addressesLine) }] },
      ];

  return (
    <>
      <SectionHeader section={section} title="HIP-3" photo={PERPETUALS_PHOTO} activeHref="/hip3/dexs" />
      <ScreenOnly>
        <PanelStack>
          <PanelBoard rows={rows} />
          <Faq items={HIP3_DEXS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <Hip3DexsReport data={data} onRetry={read.refetch} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/hip3/dexs`: the DEXs tab of the HIP-3 section, in a view mode the server read from the address. */
export function Hip3DexsPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <Hip3DexsBody />
    </ViewModeProvider>
  );
}
