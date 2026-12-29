"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelRow, PanelStack } from "@/components/socle/PanelRow";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useBuilderCodesTrends, type Block, type BuilderCodesTrends, type BuilderCodesTrendsRange } from "@/services/builder-codes";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { changeText, dateText, pctText } from "../../hip3/shared/labels";
import { useMinWidth } from "../../perpetuals/shared/useMinWidth";
import { PhoneFold, useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { fullCountText, usdText } from "../shared/labels";
import { BUILDER_CODES_TRENDS_FAQ } from "./faq";
import { lastIndexWith, newestReadAt } from "./model";
import { bpText, ratesView } from "./rates";
import { ActivePanel, PairsPanel } from "./panels/DailyCountPanel";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { CoveragePanel } from "./panels/CoveragePanel";
import { FeesPanel } from "./panels/FeesPanel";
import { RatesPanel } from "./panels/RatesPanel";
import { RecentPanel } from "./panels/RecentPanel";
import { WeeksPanel } from "./panels/WeeksPanel";
import { BuilderCodesTrendsReport } from "./report/BuilderCodesTrendsReport";

const SECTION = HL_SECTIONS.find((section) => section.id === "builder-codes");

/** Two panels sit side by side from this width; under it each has the whole row. */
const PAIR_FROM = 1400;

/** The one line a phone shows on a folded panel. */
function summaries(data: BuilderCodesTrends | null) {
  const day = data?.recent.data?.rows.find((row) => row.window === "24h") ?? null;
  const pairs = data?.pairs.data ? lastIndexWith(data.pairs.data.pairs) : -1;
  const active = data?.active.data ? lastIndexWith(data.active.data.active) : -1;
  const top10Index = data?.concentration.data ? lastIndexWith(data.concentration.data.top10) : -1;
  const rates = data?.rates.data && data.rates.data.builders.length > 0 ? ratesView(data.rates.data) : null;
  const latestWeek = data?.weeks.data?.rows.find((row) => row.complete) ?? null;
  return {
    recent: day ? `${usdText(day.builderFees)} in builder fees over 24 hours` : "24 hours, 7 days, 30 days",
    rates: rates?.lowest && rates.highest ? `${bpText(rates.lowest.medianBp)} to ${bpText(rates.highest.medianBp)}, median day` : "Builder fee rate, by day",
    pairs: pairs >= 0 && data?.pairs.data ? `${fullCountText(data.pairs.data.pairs[pairs] as number)} pairs on ${dateText(data.pairs.data.days[pairs])}` : "Builder-user pairs a day",
    active: active >= 0 && data?.active.data ? `${fullCountText(data.active.data.active[active] as number)} builders on ${dateText(data.active.data.days[active])}` : "Builders with a fill, by day",
    concentration: top10Index >= 0 && data?.concentration.data ? `Largest 10 held ${pctText(data.concentration.data.top10[top10Index] as number)} on ${dateText(data.concentration.data.days[top10Index])}` : "Share held by the largest builders",
    weeks: latestWeek?.builderFees.value != null ? `${usdText(latestWeek.builderFees.value)} in the last complete week${latestWeek.change.value !== null ? `, ${changeText(latestWeek.change.value)}` : ""}` : "The last 13 weeks",
  };
}

/**
 * The Builder codes Trends tab. One read (`/builder-codes/trends?range=`, every 60 s while mounted) feeds every panel and
 * the Report. The coverage is said once at the top; a block that could not be read is one line, never an empty box; a
 * failure of the whole read is one line with a Retry. On a phone the coverage and the fees chart come first and every
 * other panel is folded under its summary.
 */
/** The one value of a daily series that never changes, with the days read; null when it moves or holds fewer than two days. */
export function sameEveryDay(values: readonly (number | null)[]): { value: number; days: number } | null {
  const read = values.filter((value): value is number => value !== null);
  return read.length > 1 && read.every((value) => value === read[0]) ? { value: read[0], days: read.length } : null;
}

function TrendsBody({ initialRange }: { initialRange: BuilderCodesTrendsRange }) {
  useTopOnViewSwitch();
  const router = useRouter();
  const pathname = usePathname();
  const phone = useIsPhone();
  const paired = useMinWidth(PAIR_FROM);
  const [range, setRange] = useState(initialRange);
  const hook = useBuilderCodesTrends(range);
  const base = useReadState(hook);
  // The previous range stays on screen while a new one is read: until it comes, the panels wait, so a series is never
  // shown under the label of another range.
  const pending = base.data !== null && base.data.coverage.data !== null && base.data.coverage.data.range !== range;
  const read = useMemo(() => (pending ? { ...base, data: null, isLoading: true, hasError: false } : base), [base, pending]);
  const data = read.data;
  const summary = summaries(data);
  useReportReadTime(data ? newestReadAt(data) : null);

  const onRange = useCallback(
    (next: BuilderCodesTrendsRange) => {
      setRange(next);
      router.replace(`${pathname}?range=${next}`, { scroll: false });
    },
    [router, pathname]
  );

  const section = SECTION ? rebuiltGroup(SECTION) : undefined;
  if (!section) return null;

  const retry = read.refetch;
  const lineOf = (block: Block<unknown> | undefined) => data !== null && block !== undefined && block.data === null;
  const failed = data === null && read.hasError && !read.isLoading;
  const lines = { coverage: lineOf(data?.coverage), recent: lineOf(data?.recent), fees: lineOf(data?.fees), pairs: lineOf(data?.pairs), active: lineOf(data?.active), concentration: lineOf(data?.concentration), rates: lineOf(data?.rates), weeks: lineOf(data?.weeks) };
  // The same count every day read is one sentence, not a wall of equal bars.
  const everyDay = data?.active.data ? sameEveryDay(data.active.data.active) : null;
  if (everyDay) lines.active = true;
  const nodes = {
    coverage: lines.coverage ? <BlockLine name="The days read" block={data?.coverage} onRetry={retry} /> : <CoveragePanel read={read} range={range} onRange={onRange} />,
    recent: lines.recent ? <BlockLine name="The recent windows" block={data?.recent} onRetry={retry} /> : <RecentPanel read={read} />,
    fees: lines.fees ? <BlockLine name="The builder fees by day" block={data?.fees} onRetry={retry} /> : <FeesPanel read={read} range={range} onRange={onRange} />,
    rates: lines.rates ? <BlockLine name="The fee rates" block={data?.rates} onRetry={retry} /> : <RatesPanel read={read} />,
    pairs: lines.pairs ? <BlockLine name="The builder-user pairs" block={data?.pairs} onRetry={retry} /> : <PairsPanel read={read} range={range} />,
    active: everyDay ? (
      <StatusLine title="Active builders per day">{`${everyDay.value} tracked builders had at least one fill on each of the ${everyDay.days} days read.`}</StatusLine>
    ) : lines.active ? <BlockLine name="The active builders" block={data?.active} onRetry={retry} /> : <ActivePanel read={read} range={range} />,
    concentration: lines.concentration ? <BlockLine name="The concentration" block={data?.concentration} onRetry={retry} /> : <ConcentrationPanel read={read} range={range} />,
    weeks: lines.weeks ? <BlockLine name="The weeks" block={data?.weeks} onRetry={retry} /> : <WeeksPanel read={read} />,
  };

  const folded = (title: string, text: string, node: ReactNode, isLine: boolean) =>
    isLine ? node : (
      <PhoneFold title={title} summary={text}>
        {node}
      </PhoneFold>
    );
  const alone = (node: ReactNode, isLine: boolean) => (isLine ? node : <PanelRow variant="full">{node}</PanelRow>);

  return (
    <>
      <SectionHeader section={section} title="Builder codes" photo={PERPETUALS_PHOTO} activeHref="/builder-codes/trends" />
      <ScreenOnly>
        <PanelStack>
          {failed ? (
            <StatusLine title="Builder trends could not be read" action={{ label: "Retry", onClick: retry }}>
              The history did not come back. It is asked again by itself.
            </StatusLine>
          ) : (
            <>
              {phone ? (
                <>
                  {alone(nodes.coverage, lines.coverage)}
                  {alone(nodes.fees, lines.fees)}
                  {folded("What does each app charge me?", summary.rates, nodes.rates, lines.rates)}
                  {folded("Recent windows", summary.recent, nodes.recent, lines.recent)}
                  {folded("Pairs per day", summary.pairs, nodes.pairs, lines.pairs)}
                  {folded("Active builders", summary.active, nodes.active, lines.active)}
                  {folded("Concentration", summary.concentration, nodes.concentration, lines.concentration)}
                  {folded("By week", summary.weeks, nodes.weeks, lines.weeks)}
                </>
              ) : (
                <>
                  {lines.coverage || lines.recent || !paired ? (
                    <>
                      {alone(nodes.coverage, lines.coverage)}
                      {alone(nodes.recent, lines.recent)}
                    </>
                  ) : (
                    <PanelRow variant="halves" className="items-start">
                      {nodes.coverage}
                      {nodes.recent}
                    </PanelRow>
                  )}
                  {alone(nodes.fees, lines.fees)}
                  {alone(nodes.rates, lines.rates)}
                  {lines.pairs || lines.active || !paired ? (
                    <>
                      {alone(nodes.pairs, lines.pairs)}
                      {alone(nodes.active, lines.active)}
                    </>
                  ) : (
                    <PanelRow variant="halves" className="items-start">
                      {nodes.pairs}
                      {nodes.active}
                    </PanelRow>
                  )}
                  {alone(nodes.concentration, lines.concentration)}
                  {alone(nodes.weeks, lines.weeks)}
                </>
              )}
            </>
          )}
          <Faq items={BUILDER_CODES_TRENDS_FAQ} />
        </PanelStack>
      </ScreenOnly>
      <ReportOnly>
        <PanelStack>{data ? <BuilderCodesTrendsReport data={data} range={range} onRetry={retry} /> : <ReportWaiting failed={read.hasError && !read.isLoading} onRetry={retry} loadingText="Reading the history" />}</PanelStack>
      </ReportOnly>
    </>
  );
}

/** The page of `/builder-codes/trends`, opened on the range of the address (`?range=30d`), 90 days by default. */
export function BuilderCodesTrendsPage({ initialView, initialRange }: { initialView: ViewMode; initialRange: BuilderCodesTrendsRange }) {
  return (
    <ViewModeProvider initial={initialView}>
      <TrendsBody initialRange={initialRange} />
    </ViewModeProvider>
  );
}
