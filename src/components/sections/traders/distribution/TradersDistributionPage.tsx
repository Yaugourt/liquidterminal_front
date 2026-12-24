"use client";

import { useState, type ReactNode } from "react";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useTradersDistribution, type Block, type FileWindow } from "@/services/traders";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { countText, pctText, signedUsdText, stampText, WINDOW_SHORT } from "../shared/labels";
import { DISTRIBUTION_FAQ } from "./faq";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { DistributionGlancePanel } from "./panels/DistributionGlancePanel";
import { ResultBySizePanel } from "./panels/ResultBySizePanel";
import { SizesPanel } from "./panels/SizesPanel";
import { SpreadPanel } from "./panels/SpreadPanel";
import { DistributionReport } from "./report/DistributionReport";

const TRADERS = HL_SECTIONS.find((section) => section.id === "traders");

const readTo = (blocks: ReadonlyArray<Block<unknown>>) => blocks.reduce<number | null>((max, block) => (block.readAt !== null && (max === null || block.readAt > max) ? block.readAt : max), null);

/**
 * The Traders Distribution: how the accounts listed in Hyperliquid's ranking file split by size, and how few of them hold
 * the value, the volume, the gains and the losses. One read holds the four windows (`/traders/distribution`, again every
 * 60 s); each lower panel picks its own window. On a phone the glance comes first and the rest is folded.
 */
function DistributionBody() {
  useTopOnViewSwitch();
  const phone = useIsPhone();
  const [concentrationWindow, setConcentrationWindow] = useState<FileWindow>("week");
  const [resultWindow, setResultWindow] = useState<FileWindow>("week");
  const [spreadWindow, setSpreadWindow] = useState<FileWindow>("week");
  const hook = useTradersDistribution();
  const read = useReadState(hook);
  const data = read.data;
  const to = data ? readTo([data.glance, data.sizes, data.concentration, data.resultBySize, data.spread]) : null;

  useReportReadTime(to);
  const section = TRADERS ? rebuiltGroup(TRADERS) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const isLine = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const line = (name: string, block: Block<unknown> | undefined) => <BlockLine name={name} block={block!} onRetry={retry} />;
  const c = data?.concentration.data ?? null;
  const r = data?.resultBySize.data?.windows[resultWindow] ?? null;
  const s = data?.spread.data?.windows[spreadWindow] ?? null;
  const sizes = data?.sizes.data ?? null;
  const small = sizes?.classes.find((row) => row.key === "under1k") ?? null;

  const node = (name: string, block: Block<unknown> | undefined, panel: ReactNode) => (isLine(block) ? line(name, block) : panel);
  const fold = (title: string, summary: string, body: ReactNode, open: boolean) => (phone && !open ? <PhoneFold title={title} summary={summary}>{body}</PhoneFold> : <PanelRow>{body}</PanelRow>);

  return (
    <>
      <SectionHeader section={section} title="Traders" photo={PERPETUALS_PHOTO} activeHref="/traders/distribution" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Distribution could not be read" action={{ label: "Retry", onClick: retry }}>
              The ranking file did not come back. It is asked again on its own.
            </StatusLine>
          ) : (
            <>
              <p className="px-1 text-[12px] leading-4 text-text-secondary">Listed accounts only: the rows of Hyperliquid&apos;s ranking file, not all of Hyperliquid.</p>
              {node("The figures of the listed accounts", data?.glance, <PanelRow><DistributionGlancePanel read={read} /></PanelRow>)}
              {fold("Accounts by size", small ? `${pctText(small.accountShare)} of listed accounts under $1K` : "Six classes by value now", node("The size classes", data?.sizes, <SizesPanel read={read} phone={phone} />), isLine(data?.sizes))}
              {fold("Concentration", c?.value.half != null ? `Half of the value in ${countText(c.value.half)} accounts` : "Share held by the largest", node("The concentration", data?.concentration, <ConcentrationPanel read={read} window={concentrationWindow} onWindow={setConcentrationWindow} phone={phone} />), isLine(data?.concentration))}
              {fold("Result by size", r ? `${countText(r.traded)} listed accounts traded, ${WINDOW_SHORT[resultWindow]}` : "Accounts that traded, by size", node("The results by size", data?.resultBySize, <ResultBySizePanel read={read} window={resultWindow} onWindow={setResultWindow} phone={phone} />), isLine(data?.resultBySize))}
              {fold("Results spread", s?.median != null ? `Median ${signedUsdText(s.median)}, ${WINDOW_SHORT[spreadWindow]}` : "Results in classes of dollars", node("The spread of results", data?.spread, <SpreadPanel read={read} window={spreadWindow} onWindow={setSpreadWindow} />), isLine(data?.spread))}
            </>
          )}
          {to && <p className="px-1 text-[12px] leading-4 text-text-secondary">{`Data read up to ${stampText(to)}. Each panel gives its own read time.`}</p>}
          <Faq items={DISTRIBUTION_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data && to ? <DistributionReport data={data} readAt={to} window={resultWindow} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the ranking file" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/traders/distribution`, in a view mode the server read from the address. */
export function TradersDistributionPage({ initialView }: { initialView: ViewMode }) {
  return (
    <ViewModeProvider initial={initialView}>
      <DistributionBody />
    </ViewModeProvider>
  );
}
