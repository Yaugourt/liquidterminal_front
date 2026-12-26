"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { compactCount } from "@/lib/formatters/numberFormatting";
import type { Block, BuilderCodesTrends, BuilderCodesTrendsRange } from "@/services/builder-codes";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { dateText } from "../../../hip3/shared/labels";
import { fullCountText } from "../../shared/labels";
import { BuilderDayBars } from "../charts/BuilderDayBars";
import { builderTone, lastIndexWith, medianOf, rangeWords, stackOf } from "../model";
import { FILES_SOURCES, type TrendsRead } from "../read";

/** A count a day on the scale ("20K"). */
const axis = (value: number) => compactCount(value, { fallback: "" });

const isEmpty = (data: DailyCount) => data.days.length === 0;

interface DailyCount {
  days: string[];
  values: Array<number | null>;
}

interface Config {
  id: string;
  title: string;
  /** What the figures and the tip call one value ("pairs", "builders"). */
  unit: string;
  /** What the chart is, for a screen reader. */
  what: string;
  legend: string[];
  empty: string;
  pick: (answer: BuilderCodesTrends) => Block<DailyCount>;
  claim: (last: number, day: string) => string;
}

const PAIRS: Config = {
  id: "builder-codes-pairs",
  title: "Builder-user pairs per day",
  unit: "pairs",
  what: "Builder-user pairs per day",
  legend: ["Summed over builders", "Not distinct users: a user of two builders counts twice"],
  empty: "No day was read in this range",
  pick: (answer) => {
    const block = answer.pairs;
    return { ...block, data: block.data ? { days: block.data.days, values: block.data.pairs } : null };
  },
  claim: (last, day) => `${fullCountText(last)} builder-user pairs on ${dateText(day)}.`,
};

const ACTIVE: Config = {
  id: "builder-codes-active",
  title: "Active builders per day",
  unit: "builders",
  what: "Active builders per day",
  legend: ["Builders with at least one fill", "Of the tracked builders"],
  empty: "No day was read in this range",
  pick: (answer) => {
    const block = answer.active;
    return { ...block, data: block.data ? { days: block.data.days, values: block.data.active } : null };
  },
  claim: (last, day) => `${fullCountText(last)} builders had a fill on ${dateText(day)}.`,
};

/** A panel of one count a day (builder-user pairs, active builders): single bars, hatched days not read, last and median day read. */
function DailyCountPanel({ config, read, range }: { config: Config; read: TrendsRead; range: BuilderCodesTrendsRange }) {
  const state = useBlockPanel(read, config.pick, { expected: FILES_SOURCES, isEmpty });
  const data = read.data ? config.pick(read.data).data : null;
  const last = data ? lastIndexWith(data.values) : -1;
  const median = data ? medianOf(data.values) : null;
  const words = rangeWords(range);
  const none = <NoData reason="No day of this range was read" />;
  return (
    <Panel
      id={config.id}
      title={config.title}
      suffix={words}
      capture={{ filename: config.id, claim: data && last >= 0 ? config.claim(data.values[last] as number, data.days[last]) : undefined }}
      figures={
        data && (
          <Figures>
            <Figure label="Last day read" value={last < 0 ? none : fullCountText(data.values[last] as number)} sub={last < 0 ? undefined : dateText(data.days[last])} />
            <Figure label="Median day read" size="sm" value={median === null ? none : fullCountText(Math.round(median))} sub={`${config.unit} a day`} />
          </Figures>
        )
      }
      legend={<Legend items={config.legend.map((label) => ({ label }))} />}
      emptyLabel={config.empty}
      skeleton="block"
      reserveHeight={260}
      {...state}
    >
      {data && (
        <BuilderDayBars
          days={data.days}
          stacks={[stackOf("count", builderTone(0), data.values)]}
          label={`${config.what} over ${words}`}
          formatAxis={axis}
          formatTop={(value) => fullCountText(value)}
          height={200}
          tip={(index) => {
            const value = data.values[index];
            return (
              <>
                <TipTitle>{dateText(data.days[index])}, UTC day</TipTitle>
                <TipLine>{value === null ? "Not read" : <TipFigure label={config.unit[0].toUpperCase() + config.unit.slice(1)} value={fullCountText(value)} />}</TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}

export const PairsPanel = ({ read, range }: { read: TrendsRead; range: BuilderCodesTrendsRange }) => <DailyCountPanel config={PAIRS} read={read} range={range} />;
export const ActivePanel = ({ read, range }: { read: TrendsRead; range: BuilderCodesTrendsRange }) => <DailyCountPanel config={ACTIVE} read={read} range={range} />;
