import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/common";
import { AlertsBlock } from "@/components/socle/demo/AlertsBlock";
import { HeaderBlock } from "@/components/socle/demo/HeaderBlock";
import { MenuBlock } from "@/components/socle/demo/MenuBlock";
import { PanelBlock } from "@/components/socle/demo/PanelBlock";
import { ReportDemo } from "@/components/socle/demo/ReportDemo";
import { TrackBlock } from "@/components/socle/demo/TrackBlock";
import { TutorialBlock } from "@/components/socle/demo/TutorialBlock";
import { ViewsBlock } from "@/components/socle/demo/ViewsBlock";
import { TokensBlock } from "@/components/socle/demo/TokensBlock";
import { parsePanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import { parseViewMode } from "@/components/socle/view-mode";

// Internal demo of the redesign foundation: never indexed, absent from the
// menu and the sitemap.
export const metadata: Metadata = {
  title: "Socle",
  robots: { index: false, follow: false },
};

/** The tab of the demo header band that is the current page, read from `?tab=`. */
const DEMO_TABS: Record<string, string> = { b: "/socle?tab=b", c: "/socle?tab=c" };

/**
 * Hidden demo page of the redesign foundation. Each foundation brick adds its
 * own block below. Unlike /labs it stays visible on Vercel previews (a
 * `next build` always has NODE_ENV=production): only the production
 * environment answers 404.
 *
 * It is also the model of a page with a Report: a server component that reads
 * `?view=` and `?show=` and hands them to `ViewModeProvider`, so a link to the Report opens
 * on the Report with no Screen paint first. Screen shows the blocks, Report
 * shows the demo sheet.
 */
export default async function SoclePage({ searchParams }: { searchParams: Promise<{ view?: string | string[]; show?: string | string[]; tab?: string | string[] }> }) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const { view, show, tab } = await searchParams;

  return (
    <ViewModeProvider initial={parseViewMode(view)} show={parsePanelView(show)}>
      {/* The shell renders this page flush (see isFlushPath): the stack gives the margin and the gutter of a rebuilt page. */}
      <PanelStack className="gap-10 pb-10 pt-8">
        <PageHeader title="Socle" />
        <ScreenOnly>
          <div className="space-y-10">
            <TokensBlock />
            <MenuBlock />
            <HeaderBlock activeTab={(typeof tab === "string" && DEMO_TABS[tab]) || "/socle"} />
            <ViewsBlock />
            <PanelBlock />
            <TutorialBlock />
            <AlertsBlock />
            <TrackBlock />
          </div>
        </ScreenOnly>
        <ReportOnly>
          <ReportDemo />
        </ReportOnly>
      </PanelStack>
    </ViewModeProvider>
  );
}
