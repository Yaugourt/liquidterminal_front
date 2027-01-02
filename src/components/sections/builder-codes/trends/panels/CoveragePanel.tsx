"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import type { BuilderCodesCoverage, BuilderCodesTrends, BuilderCodesTrendsRange } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dateText } from "../../../hip3/shared/labels";
import { fullCountText } from "../../shared/labels";
import { missingText, RANGES, rangeWords } from "../model";
import { FILES_SOURCES, type TrendsRead } from "../read";

const pick = (answer: BuilderCodesTrends) => answer.coverage;
const isEmpty = (data: BuilderCodesCoverage) => data.daysInRange === 0;

/** The days whose sums are too low: the files of some builders are not read up to the last day. */
const behindText = (data: BuilderCodesCoverage) =>
  data.behind ? ` From ${dateText(data.behind.from)} on the sums are too low: the files of ${fullCountText(data.behind.builders)} of the ${fullCountText(data.tracked)} builders are not read up to the last day.` : "";

/**
 * The days of the range that were read, said once for the whole page: the last day read, how many of the days have a
 * file, the builders of the table, and the days that were not read. The range switch of the page sits here and in the
 * fees panel; every daily panel follows it.
 */
export function CoveragePanel({ read, range, onRange }: { read: TrendsRead; range: BuilderCodesTrendsRange; onRange: (range: BuilderCodesTrendsRange) => void }) {
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const data = read.data?.coverage.data ?? null;
  return (
    <Panel
      id="builder-codes-coverage"
      title="Days read"
      suffix={rangeWords(range)}
      control={<PanelSegment label="Range" options={RANGES.map(({ value, label }) => ({ value, label }))} value={range} onChange={onRange} />}
      controlWraps
      capture={false}
      figures={
        data && (
          <Figures>
            <Figure label="Last day read" value={data.lastReadDay === null ? <NoData reason="No day of this range was read" /> : dateText(data.lastReadDay)} sub="UTC day" />
            <Figure label="Days read" value={`${data.daysRead} of ${data.daysInRange}`} sub={`from ${dateText(data.firstDay)}`} />
            <Figure label="Builders tracked" value={fullCountText(data.tracked)} sub="in the table" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "A day not read is hatched, never zero" }]} />}
      emptyLabel="No day is stored yet"
      reserveHeight={120}
      {...state}
    >
      {data && (
        <p className="text-[13px] leading-5 text-text-secondary" data-testid="missing-days">
          {data.missingDays.length === 0 ? "Every day of the range was read." : `Not read: ${missingText(data.missingDays)} (${data.missingDays.length} ${data.missingDays.length === 1 ? "day" : "days"}).`}
          {behindText(data)}
        </p>
      )}
    </Panel>
  );
}
