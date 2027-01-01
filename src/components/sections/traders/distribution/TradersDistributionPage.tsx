"use client";

import { useState } from "react";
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
import { useTradersDistribution, type Block, type FileWindow } from "@/services/traders";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { lineFor, sectionRows } from "../shared/board";
import { countText, pctText, signedUsdText, stampText, WINDOW_SHORT } from "../shared/labels";
import { DISTRIBUTION_FAQ } from "./faq";
import { valueMeasure } from "./model";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { DistributionGlancePanel } from "./panels/DistributionGlancePanel";
import { DollarsByResultPanel } from "./panels/DollarsByResultPanel";
import { ResultBySizePanel } from "./panels/ResultBySizePanel";
import { SizesPanel } from "./panels/SizesPanel";
import { SpreadPanel } from "./panels/SpreadPanel";
import { WinShareGridPanel } from "./panels/WinShareGridPanel";
import { DistributionReport } from "./report/DistributionReport";

const TRADERS = HL_SECTIONS.find((section) => section.id === "traders");

const readTo = (blocks: ReadonlyArray<Block<unknown>>) => blocks.reduce<number | null>((max, block) => (block.readAt !== null && (max === null || block.readAt > max) ? block.readAt : max), null);

const WHOLE = { id: "distribution", name: "Distribution" } as const;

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
  const failed = data === null && read.hasError && !read.isLoading;
  const held = data?.concentration.data ? valueMeasure(data.concentration.data) : null;
  const r = data?.resultBySize.data?.windows[resultWindow] ?? null;
  const s = data?.spread.data?.windows[spreadWindow] ?? null;
  const small = data?.sizes.data?.classes.find((row) => row.key === "under1k") ?? null;
  const resultLine = lineFor(read, WHOLE, "results", "The results by size", data?.resultBySize);
  const spreadLine = lineFor(read, WHOLE, "spread", "The spread of results", data?.spread);

  const rows = sectionRows([
    { variant: "full", panels: [{ key: "glance", kind: "figures", node: <DistributionGlancePanel read={read} />, line: lineFor(read, WHOLE, "glance", "The figures of the listed accounts", data?.glance) }] },
    {
      variant: "halves",
      panels: [
        { key: "sizes", kind: "mixed", size: "medium", node: <SizesPanel read={read} phone={phone} />, line: lineFor(read, WHOLE, "sizes", "The size classes", data?.sizes), fold: { title: "Who holds the money?", summary: small ? `${pctText(small.accountShare)} of listed accounts under $1K` : "Six classes by value now" } },
        {
          key: "concentration",
          kind: "mixed",
          size: "medium",
          node: <ConcentrationPanel read={read} window={concentrationWindow} onWindow={setConcentrationWindow} phone={phone} />,
          line: lineFor(read, WHOLE, "concentration", "The concentration", data?.concentration),
          fold: { title: "How few accounts make most of it?", summary: held?.measure.half != null ? `Half of the value in ${countText(held.measure.half)} accounts${held.traded ? " that have traded" : ""}` : "Share held by the largest" },
        },
      ],
    },
    {
      variant: "halves",
      panels: [
        { key: "result", kind: "mixed", size: "medium", node: <ResultBySizePanel read={read} window={resultWindow} onWindow={setResultWindow} phone={phone} />, line: resultLine, fold: { title: "Which size of account made the money?", summary: r ? `${countText(r.traded)} listed accounts traded, ${WINDOW_SHORT[resultWindow]}` : "Accounts that traded, by size" } },
        { key: "wins", kind: "mixed", size: "medium", node: <WinShareGridPanel read={read} />, line: resultLine, fold: { title: "Do bigger accounts win more often?", summary: "Share in gain by size, four windows" } },
      ],
    },
    {
      variant: "halves",
      panels: [
        { key: "spread", kind: "mixed", size: "medium", node: <SpreadPanel read={read} window={spreadWindow} onWindow={setSpreadWindow} />, line: spreadLine, fold: { title: "How much do most accounts win or lose?", summary: s?.median != null ? `Median ${signedUsdText(s.median)}, ${WINDOW_SHORT[spreadWindow]}` : "Results in classes of dollars" } },
        { key: "dollars", kind: "chart", node: <DollarsByResultPanel read={read} window={spreadWindow} onWindow={setSpreadWindow} />, line: spreadLine, fold: { title: "Many small winners, or a few big ones?", summary: `Dollars by class of result, ${WINDOW_SHORT[spreadWindow]}` } },
      ],
    },
  ]);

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
              <PanelBoard rows={rows} />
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
export function TradersDistributionPage({ initialView, initialShow }: { initialView: ViewMode; initialShow: PanelView }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <DistributionBody />
    </ViewModeProvider>
  );
}
