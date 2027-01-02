"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Faq } from "@/components/socle/Faq";
import { useReportReadTime } from "@/components/socle/page-chrome";
import { PERPETUALS_PHOTO } from "@/components/socle/photos/perpetuals";
import { PanelBoard, type BoardPanel, type BoardRow } from "@/components/socle/PanelBoard";
import type { PanelView } from "@/components/socle/panel-view";
import { PanelStack } from "@/components/socle/PanelRow";
import { usePanelView } from "@/components/socle/PanelView";
import { PhoneFold } from "@/components/socle/PhoneFold";
import { SectionHeader } from "@/components/socle/SectionHeader";
import { ReportOnly, ScreenOnly, ViewModeProvider } from "@/components/socle/ViewMode";
import type { ViewMode } from "@/components/socle/view-mode";
import { HL_SECTIONS, rebuiltGroup } from "@/lib/sidebar-config";
import { useBuilderCodesTrends, type Block, type BuilderCodesTrends, type BuilderCodesTrendsRange } from "@/services/builder-codes";
import { BlockLine } from "../../hip3/shared/BlockLine";
import { changeText, dateText, pctText } from "../../hip3/shared/labels";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { useReadState } from "../../perpetuals/shared/read";
import { ReportWaiting } from "../../perpetuals/shared/report-parts";
import { useTopOnViewSwitch } from "../../perpetuals/shared/useTopOnViewSwitch";
import { addressWith } from "../shared/address";
import { fullCountText, usdText } from "../shared/labels";
import { BUILDER_CODES_TRENDS_FAQ } from "./faq";
import { lastIndexWith, newestReadAt } from "./model";
import { bpText, ratesView } from "./rates";
import { ActivePanel, PairsPanel } from "./panels/DailyCountPanel";
import { ConcentrationPanel } from "./panels/ConcentrationPanel";
import { CoveragePanel } from "./panels/CoveragePanel";
import { FeesPanel } from "./panels/FeesPanel";
import { HEAT_TITLE, HeatPanel } from "./panels/HeatPanel";
import { NEW_PAIRS_TITLE, NewPairsPanel } from "./panels/NewPairsPanel";
import { PER_PAIR_TITLE, PerPairPanel } from "./panels/PerPairPanel";
import { RatesPanel } from "./panels/RatesPanel";
import { RecentPanel } from "./panels/RecentPanel";
import { WeeksPanel } from "./panels/WeeksPanel";
import { BuilderCodesTrendsReport } from "./report/BuilderCodesTrendsReport";

const SECTION = HL_SECTIONS.find((section) => section.id === "builder-codes");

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
 * other panel is folded under its summary. The daily series the charts draw are rows in Tables.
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
  const tables = usePanelView() === "tables";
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
      router.replace(addressWith(pathname, { range: next }), { scroll: false });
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
  // A block that was not read is one line in every view, never a panel in one and nothing in the others.
  const part = (line: boolean, name: string, block: Block<unknown> | undefined, panel: BoardPanel): BoardPanel => (line ? { ...panel, kind: "mixed", node: <BlockLine name={name} block={block} onRetry={retry} /> } : panel);
  // Half a page is enough for a chart of a series, not for a table of seven columns.
  const size = tables ? "wide" : "medium";
  // An answer from before the new pairs were read has the count alone.
  const plain = data?.pairs.data != null && !data.pairs.data.newPairs;
  const coverage = part(lines.coverage, "The days read", data?.coverage, { key: "coverage", kind: "figures", node: <CoveragePanel read={read} range={range} onRange={onRange} /> });
  const recent = part(lines.recent, "The recent windows", data?.recent, { key: "recent", kind: "table", node: <PhoneFold title="Recent windows" summary={summary.recent}><RecentPanel read={read} /></PhoneFold> });
  const fees = part(lines.fees, "The builder fees by day", data?.fees, { key: "fees", kind: "mixed", size: "wide", node: <FeesPanel read={read} range={range} onRange={onRange} /> });
  const rates = part(lines.rates, "The fee rates", data?.rates, { key: "rates", kind: "mixed", size: "wide", node: <PhoneFold title="What does each app charge me?" summary={summary.rates}><RatesPanel read={read} /></PhoneFold> });
  const pairs = part(lines.pairs, "The builder-user pairs", data?.pairs, {
    key: "pairs",
    kind: plain ? "chart" : "mixed",
    size,
    node: plain ? <PhoneFold title="Pairs per day" summary={summary.pairs}><PairsPanel read={read} range={range} /></PhoneFold> : <PhoneFold title={tables ? "Day by day" : NEW_PAIRS_TITLE} summary={summary.pairs}><NewPairsPanel read={read} range={range} /></PhoneFold>,
  });
  const concentration = part(lines.concentration, "The concentration", data?.concentration, { key: "concentration", kind: "chart", node: <PhoneFold title="Concentration" summary={summary.concentration}><ConcentrationPanel read={read} range={range} /></PhoneFold> });
  const weeks = part(lines.weeks, "The weeks", data?.weeks, { key: "weeks", kind: "mixed", size, node: <PhoneFold title="By week" summary={summary.weeks}><WeeksPanel read={read} /></PhoneFold> });
  const active: BoardPanel = everyDay
    ? { key: "active", kind: "mixed", size: "wide", node: <StatusLine title="Active builders per day">{`${everyDay.value} tracked builders had at least one fill on each of the ${everyDay.days} days read.`}</StatusLine> }
    : part(lines.active, "The active builders", data?.active, { key: "active", kind: "chart", node: <PhoneFold title="Active builders" summary={summary.active}><ActivePanel read={read} range={range} /></PhoneFold> });
  // What is drawn from the fees has nothing to say when they were not read: their line says it once.
  const heat: BoardRow[] = lines.fees ? [] : [{ panels: [{ key: "heat", kind: "chart", size: "wide", node: <PhoneFold title={HEAT_TITLE} summary="Share of the week's fees, builder by builder"><HeatPanel read={read} range={range} /></PhoneFold> }] }];
  const perPair: BoardPanel[] = lines.fees || lines.pairs ? [] : [{ key: "per-pair", kind: "chart", node: <PhoneFold title={PER_PAIR_TITLE} summary="Builder fees per user of an app, by day"><PerPairPanel read={read} range={range} /></PhoneFold> }];
  const rows: BoardRow[] = [
    { variant: "halves", align: "start", panels: [coverage, recent] },
    { panels: [fees] },
    { panels: [rates] },
    ...heat,
    { variant: "halves", align: "start", panels: [pairs, ...perPair] },
    { panels: [concentration] },
    { panels: [weeks] },
    { panels: [active] },
  ];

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
            <PanelBoard rows={rows} />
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
export function BuilderCodesTrendsPage({ initialView, initialShow, initialRange }: { initialView: ViewMode; initialShow: PanelView; initialRange: BuilderCodesTrendsRange }) {
  return (
    <ViewModeProvider initial={initialView} show={initialShow}>
      <TrendsBody initialRange={initialRange} />
    </ViewModeProvider>
  );
}
