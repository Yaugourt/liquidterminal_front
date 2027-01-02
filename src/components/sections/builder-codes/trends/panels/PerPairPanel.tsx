"use client";

import { useMemo } from "react";
import { LineChart } from "@/components/socle/charts/LineChart";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { Block, BuilderCodesTrends, BuilderCodesTrendsRange } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dateText } from "../../../hip3/shared/labels";
import { usdText } from "../../shared/labels";
import { medianOf, rangeWords } from "../model";
import { FILES_SOURCES, type TrendsRead } from "../read";
import { perPairOf } from "../tables";

export const PER_PAIR_TITLE = "Do apps make more from each user?";

interface PerPair {
  days: string[];
  values: Array<number | null>;
}

/** The two series are one read of the same days; an answer where they are not is not divided. */
const pick = ({ fees, pairs }: BuilderCodesTrends): Block<PerPair> => {
  const same = fees.data !== null && pairs.data !== null && fees.data.days.length === pairs.data.days.length && fees.data.days[0] === pairs.data.days[0];
  return { ...pairs, data: same && fees.data && pairs.data ? { days: pairs.data.days, values: perPairOf(fees.data.total, pairs.data.pairs) } : null };
};
const isEmpty = (data: PerPair) => data.values.every((value) => value === null);

/** The builder fees of a day over its builder-user pairs: what one user of one app paid that app that day. */
export function PerPairPanel({ read, range }: { read: TrendsRead; range: BuilderCodesTrendsRange }) {
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const data = useMemo(() => (read.data ? pick(read.data).data : null), [read.data]);
  const values = data?.values ?? [];
  const recent = medianOf(values.slice(-7));
  const readOf7 = values.slice(-7).filter((value) => value !== null).length;
  const recentWords = readOf7 < 7 ? `median of ${readOf7} days read, of the last 7` : "median of the last 7 days";
  const all = medianOf(values);
  const marks = useMemo(() => {
    const days = data?.days ?? [];
    const every = Math.max(1, Math.ceil(days.length / 7));
    return days.flatMap((day, index) => ((days.length - 1 - index) % every === 0 ? [{ index, label: formatUtcDay(day) }] : []));
  }, [data]);
  const none = <NoData reason="No day of this range was read" />;
  return (
    <Panel
      id="builder-codes-per-pair"
      title={PER_PAIR_TITLE}
      suffix={rangeWords(range)}
      capture={{ filename: "builder-codes-fees-per-user-by-day", claim: recent !== null ? `A user brought an app ${usdText(recent)} in builder fees a day, ${recentWords}.` : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="A user, a day" value={recent === null ? none : usdText(recent)} sub={recent === null ? undefined : recentWords} />
            <Figure label="Whole range" size="sm" value={all === null ? none : usdText(all)} sub="median day" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Builder fees over builder-user pairs" }, { label: "A person using two apps counts twice" }, { label: "A day not read breaks the line" }]} />}
      emptyLabel="No day was read in this range"
      skeleton="block"
      reserveHeight={260}
      {...state}
    >
      {data && (
        <ChartFill height={200}>
          {(height) => (
            <LineChart
              height={height}
              values={values}
              marks={marks}
              gutter={56}
              formatValue={formatUsdAxis}
              label="Builder fees per builder-user pair, by day"
              describe={(index) => `${dateText(data.days[index])}: ${values[index] === null ? "not read" : usdText(values[index] as number)}`}
              tip={(index) => (
                <>
                  <TipTitle>{dateText(data.days[index])}, UTC day</TipTitle>
                  <TipLine>{values[index] === null ? "Not read" : <TipFigure label="Per user" value={usdText(values[index] as number)} />}</TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
