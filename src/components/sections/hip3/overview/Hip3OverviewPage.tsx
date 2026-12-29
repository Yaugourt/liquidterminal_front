"use client";

import { useMemo, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { formatCount, formatPct, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useHip3Overview, useHip3Share, type Block, type Hip3Overview } from "@/services/hip3";
import { useNewMarketVolume } from "@/services/hip3/new-market-volume";
import { useOffHours } from "@/services/hip3/off-hours";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useReadState } from "../../perpetuals/shared/read";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { bpText, changeText, pctText, spanText } from "../shared/labels";
import { activeDexOrder } from "../shared/palette";
import { hip3Faq, NEW_MARKET_FAQ, OFF_HOURS_FAQ } from "./faq";
import { activeRows, historyFigures, historyWords, paletteFor } from "./model";
import { headlineKept, keptFigures, offHoursSummary, CANDLE_EMPTY } from "./candles/model";
import { NewMarketPanel } from "./candles/NewMarketPanel";
import { OffHoursPanel } from "./candles/OffHoursPanel";
import { notServed } from "./shareModel";
import { AuctionPanel } from "./panels/AuctionPanel";
import { DexPanel } from "./panels/DexPanel";
import { GlancePanel } from "./panels/GlancePanel";
import { HaltedPanel } from "./panels/HaltedPanel";
import { HistoryPanel } from "./panels/HistoryPanel";
import { OraclePanel } from "./panels/OraclePanel";
import { RegistrationsPanel } from "./panels/RegistrationsPanel";
import { ShareRows } from "./panels/ShareRows";
import { Hip3Report } from "./report/Hip3Report";
import { newestReadAt } from "./report/model";

const HIP3 = HL_SECTIONS.find((section) => section.id === "hip3");

/** The newest read time of the page, for the top bar: never older than the time a panel shows. */
const pageReadAt = newestReadAt;

/** The summary line a phone shows on a collapsed panel (one short line of figures). */
function summaries(data: Hip3Overview | null) {
  if (!data) return null;
  const history = data.history.data;
  const fig = history ? historyFigures(history, "volume") : null;
  const rows = data.byDex.data ? activeRows(data.byDex.data.rows) : [];
  const gap = data.oracleGap.data;
  const auction = data.auction.data;
  const g = data.glance.data;
  const regs = data.registrations.data;
  return {
    history: fig && fig.totalUsd !== null ? `30 days ${formatUsdFigure(fig.totalUsd)}${fig.last7VsPrev7 !== null ? `, ${changeText(fig.last7VsPrev7)} this week` : ""}` : "Daily volume by DEX",
    dexs: rows[0] && rows[0].volumeShare !== null ? `${formatCount(rows.length)} active, ${rows[0].dex} ${pctText(rows[0].volumeShare)} of volume` : `${formatCount(rows.length)} active`,
    oracle: gap && gap.all.weighted.head !== null ? `${bpText(gap.all.weighted.head)} bp weighted, ${formatCount(gap.all.over.count)} over ${formatCount(gap.thresholdBp)} bp` : "Mark against oracle",
    auction: auction && auction.status === "open" && auction.priceAtReadHype !== null ? `${auction.priceAtReadHype.toLocaleString("en-US", { maximumFractionDigits: 2 })} HYPE, ends in ${spanText(auction.timeLeftAtReadS)}` : "The deploy auction",
    halted: g ? `${formatCount(g.dexes.halted)} of ${formatCount(g.dexes.active + g.dexes.halted)} DEXs` : "The halted DEXs",
    registrations: regs ? `${formatCount(regs.counts.registered30d)} registered in the last 30 days` : "The latest registered markets",
  };
}

/**
 * The HIP-3 Overview. One read (`/hip3/overview`, every 15 s while mounted, a 304 when nothing changed) feeds the
 * panels and the Report; a second one (`/hip3/share`, once on opening) feeds the share over time and the volume by
 * category. Switching view never reads again; the 7 and 90 day windows of the history are the only thing that asks for
 * another answer, once, when picked. A block the back could not read is one line, not an empty box, and
 * the row it was in gives its width to its neighbour. On a phone the ribbon comes first and every other panel is folded.
 */
function Hip3Body() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const hook = useHip3Overview();
  const read = useReadState(hook);
  const data = read.data;
  const shareHook = useHip3Share();
  const shareRead = useReadState(shareHook);
  const share = shareRead.data;

  const order = useMemo(() => (data ? activeDexOrder(data) : []), [data]);
  const palette = useMemo(() => paletteFor(order, data?.history.data ?? null), [order, data]);
  const overviewHistory = useMemo(() => (data ? { history: data.history } : null), [data]);
  const historyRead = useMemo(() => ({ ...read, data: overviewHistory }), [read, overviewHistory]);
  const words = data ? historyWords(data.history) : null;
  const summary = summaries(data);
  // The two charts drawn from candles have their own reads; a back without their route answers `block: null`.
  const offHours = useReadState(useOffHours());
  const newMarket = useReadState(useNewMarketVolume());

  useReportReadTime(data ? pageReadAt(data, share) : null);
  const section = HIP3 ? rebuiltGroup(HIP3) : undefined;
  if (!section) return null;

  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const glanceLine = lineOf(data?.glance);
  const dexsLine = lineOf(data?.byDex);
  const oracleLine = lineOf(data?.oracleGap);
  const auctionLine = lineOf(data?.auction);
  const registrationsLine = data !== null && (data.registrations.data === null || data.registrations.data.latest.length === 0);
  const haltedEmpty = data !== null && data.halted.data !== null && data.halted.data.rows.length === 0;
  const haltedLine = lineOf(data?.halted) || haltedEmpty;
  const retry = read.refetch;

  const historyLine = words && (
    <StatusLine title={words.title} action={words.retry ? { label: "Retry", onClick: retry } : undefined}>
      {words.text}
    </StatusLine>
  );
  const glanceNode = glanceLine ? <BlockLine name="The glance figures" block={data?.glance} onRetry={retry} /> : <GlancePanel read={read} />;
  const dexsNode = dexsLine ? <BlockLine name="The DEX list" block={data?.byDex} onRetry={retry} /> : <DexPanel read={read} palette={palette} />;
  const oracleNode = oracleLine ? <BlockLine name="The oracle gap" block={data?.oracleGap} onRetry={retry} /> : <OraclePanel read={read} palette={palette} />;
  const auctionNode = auctionLine ? <AuctionLineFor data={data} onRetry={retry} /> : <AuctionPanel read={read} />;
  const haltedNode = haltedEmpty ? <StatusLine title="No DEX is halted">Every HIP-3 DEX has a tradable market.</StatusLine> : haltedLine ? <BlockLine name="The halted DEXs" block={data?.halted} onRetry={retry} /> : <HaltedPanel read={read} />;
  const registrationsNode = registrationsLine ? <RegistrationsLine data={data} onRetry={retry} /> : <RegistrationsPanel read={read} />;
  const failed = data === null && read.hasError && !read.isLoading;
  /** A phone folds a panel under its summary; a line is shown as it is. */
  const folded = (title: string, summaryText: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={summaryText}>
        {node}
      </PhoneFold>
    );
  /** A panel alone on its row. A line already spans the page, so it is not wrapped. */
  const alone = (node: ReactNode, isLine: boolean) => (isLine ? node : <PanelRow variant="full">{node}</PanelRow>);

  const hasOffHours = offHours.data?.block !== null;
  const hasNewMarket = newMarket.data?.block !== null;
  const closed = offHours.data?.block?.data ? offHoursSummary(offHours.data.block.data.days) : null;
  const kept = newMarket.data?.block?.data ? headlineKept(keptFigures(newMarket.data.block.data.markets)) : null;
  const offHoursNode = hasOffHours ? <OffHoursPanel read={offHours} /> : null;
  const newMarketNode = hasNewMarket ? <NewMarketPanel read={newMarket} /> : null;
  const faq = [...hip3Faq(share !== null && !notServed(share.share)), ...(closed ? [OFF_HOURS_FAQ] : []), ...(kept ? [NEW_MARKET_FAQ] : [])];
  const emptyWord = (reason: string | undefined, fallback: string) => (reason && CANDLE_EMPTY[reason]) || fallback;

  return (
    <>
      <SectionHeader section={section} title="HIP-3" photo={PERPETUALS_PHOTO} activeHref="/hip3" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="HIP-3 could not be read" action={{ label: "Retry", onClick: retry }}>
              The overview did not come back.
            </StatusLine>
          ) : (
            alone(glanceNode, glanceLine)
          )}
          <ShareRows read={shareRead} phone={phone} />
          {failed ? null : phone ? (
            <>
              {historyLine ?? (
                <PhoneFold title="Volume by DEX" summary={summary?.history ?? "Daily volume by DEX"}>
                  <HistoryPanel overview={historyRead} order={order} />
                </PhoneFold>
              )}
              {folded("DEXs", summary?.dexs ?? "Active DEXs", dexsNode, dexsLine)}
              {folded("Oracle gap", summary?.oracle ?? "Mark against oracle", oracleNode, oracleLine)}
              {folded("Deploy auction", summary?.auction ?? "The deploy auction", auctionNode, auctionLine)}
              {folded("Halted DEXs", summary?.halted ?? "The halted DEXs", haltedNode, haltedLine)}
              {folded("Latest registrations", summary?.registrations ?? "The latest registered markets", registrationsNode, registrationsLine)}
              {hasOffHours && folded("Stocks while New York is closed", closed ? `${formatPct(closed.share, { decimals: 0 })} of volume while closed` : emptyWord(offHours.data?.block?.reasons[0], "Share of volume by day"), offHoursNode, false)}
              {hasNewMarket && folded("Volume after listing", kept ? `Day ${kept.age}: ${formatPct(kept.median!, { decimals: 0 })} of day 1` : emptyWord(newMarket.data?.block?.reasons[0], "Does a new market keep it?"), newMarketNode, false)}
            </>
          ) : (
            <>
              {historyLine || dexsLine ? (
                <>
                  {historyLine}
                  {alone(dexsNode, dexsLine)}
                </>
              ) : (
                <PanelRow variant="main-side" className="items-start">
                  <HistoryPanel overview={historyRead} order={order} />
                  {dexsNode}
                </PanelRow>
              )}
              {oracleLine || auctionLine ? (
                <>
                  {alone(oracleNode, oracleLine)}
                  {alone(auctionNode, auctionLine)}
                </>
              ) : (
                <PanelRow variant="halves" className="items-start">
                  {oracleNode}
                  {auctionNode}
                </PanelRow>
              )}
              {haltedLine || registrationsLine ? (
                <>
                  {alone(haltedNode, haltedLine)}
                  {alone(registrationsNode, registrationsLine)}
                </>
              ) : (
                <PanelRow variant="halves" className="items-start">
                  {haltedNode}
                  {registrationsNode}
                </PanelRow>
              )}
              {/* One row each: a day or a market is a dot, they need the width. */}
              {offHoursNode && <PanelRow variant="full">{offHoursNode}</PanelRow>}
              {newMarketNode && <PanelRow variant="full">{newMarketNode}</PanelRow>}
            </>
          )}
          <Faq items={faq} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <Hip3Report data={data} share={share} offHours={offHours.data} newMarket={newMarket.data} onRetry={read.refetch} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={read.refetch} loadingText="Reading the figures" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The line that stands in for a panel whose block the back could not read (or read for nobody yet). */
function BlockLine({ name, block, onRetry }: { name: string; block: Block<unknown> | undefined; onRetry: () => void }) {
  const noCopy = block?.reasons.some((reason) => reason.endsWith("_NO_COPY")) ?? false;
  return (
    <StatusLine title={`${name} ${name.endsWith("s") ? "are" : "is"} not read`} action={noCopy ? undefined : { label: "Retry", onClick: onRetry }}>
      {noCopy ? "The service has no copy of it yet. It is read again by itself." : "It did not come back."}
    </StatusLine>
  );
}

/** The line that stands in for the auction panel when the back has no copy of the auction. */
function AuctionLineFor({ data, onRetry }: { data: Hip3Overview | null; onRetry: () => void }) {
  const reasons = data?.auction.reasons ?? [];
  const mismatch = reasons.includes("CONTRACT_MISMATCH");
  return (
    <StatusLine title="Deploy auction is not read" action={mismatch ? { label: "Retry", onClick: onRetry } : undefined}>
      {reasons.includes("HIP3_AUCTION_NO_COPY") ? "The service has no copy of the auction yet. It is read again by itself." : "The price of the slot in progress did not come back."}
    </StatusLine>
  );
}

/** The line that stands in for the registrations panel when there is nothing to list. */
function RegistrationsLine({ data, onRetry }: { data: Hip3Overview | null; onRetry: () => void }) {
  const block = data?.registrations;
  if (block && block.data !== null) return <StatusLine title="No registration on record">No market has been registered on a HIP-3 DEX since the service began to record.</StatusLine>;
  const noCopy = block?.reasons.includes("HIP3_REGISTRATIONS_NO_COPY");
  return (
    <StatusLine title="Registrations are not read" action={noCopy ? undefined : { label: "Retry", onClick: onRetry }}>
      {noCopy ? "The service has no copy of the registrations yet. They are read again by itself." : "The latest registrations did not come back."}
    </StatusLine>
  );
}

/** The page of `/hip3`: the Overview tab of the HIP-3 section, in a view mode the server read from the address. */
export function Hip3OverviewPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <Hip3Body />
    </ViewModeProvider>
  );
}
