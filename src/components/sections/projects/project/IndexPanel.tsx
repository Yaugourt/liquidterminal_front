"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { SplitBar } from "@/components/socle/SplitBar";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectPage } from "@/services/projects";
import { changeText, pctText } from "../../hip3/shared/labels";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { Gap } from "../shared/Gap";
import { STATE_TEXT } from "../shared/IndexCell";
import { dayText, GAP_TEXT, GAP_TITLE, usdText } from "../shared/labels";

const pick = (answer: ProjectPage) => answer.index;
// The figures are a third party's: no source of ours in the foot, the legend says where they come from.
const EXPECTED = [] as const;

/**
 * The figures a third-party index gives a linked project, each with its scope written: on Hyperliquid only. The rank says
 * among what. A row without a figure says why in one line; nothing is shown as a fact of ours. A lending market also says
 * how much of what was deposited is lent out: its TVL counts only what is left. `wide`: the figures on one line, where
 * the panel has the page.
 */
export function IndexPanel({ read, wide = false }: { read: ReadState<ProjectPage>; wide?: boolean }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: () => false });
  const data = read.data?.index.data ?? null;
  const index = data?.index ?? null;
  const absent = index && index.state !== "figures" ? STATE_TEXT[index.state] : null;
  const borrowed = data?.borrowedUsd ?? null;
  // The TVL of a lending market is what was supplied minus what is borrowed: the two add up to what was supplied.
  const supplied = borrowed !== null && borrowed > 0 && index?.hlTvl != null ? index.hlTvl + borrowed : null;

  const main = index && (
    <>
      <Figure label="TVL on Hyperliquid" value={usdText(index.hlTvl)} sub={index.products !== null && index.products > 1 ? `${formatCount(index.products)} products in the index` : undefined} />
      <Figure
        label="Change, 7 days"
        size="sm"
        sub={index.change7d !== null && data?.change7dTo ? `to ${dayText(data.change7dTo)}, in dollars` : undefined}
        tone={index.change7d === null ? "neutral" : index.change7d < 0 ? "down" : "up"}
        value={index.change7d === null ? <Gap text={GAP_TEXT[index.change7dGap ?? "not_reported"]} title={GAP_TITLE[index.change7dGap ?? "not_reported"]} /> : changeText(index.change7d)}
      />
    </>
  );
  const more = index && data && (
    <>
      <Figure label="Fees, 24 hours, on Hyperliquid" size="sm" value={index.fees24h === null ? <Gap text="not reported" title={GAP_TITLE.not_reported} /> : usdText(index.fees24h)} />
      {data.rank !== null && <Figure label="Rank by TVL" size="sm" value={formatCount(data.rank)} sub={`among ${formatCount(data.withTvl)} linked with a TVL`} />}
    </>
  );

  return (
    <Panel
      id="project-index"
      title="In a third-party index"
      suffix="on Hyperliquid"
      capture={false}
      legend={<Legend items={[{ label: "Figures of a third-party index" }, { label: "Matched by a key typed by hand" }]} />}
      skeletonSize={4}
      reserveHeight={200}
      {...state}
    >
      {data && index && (
        absent ? (
          <p className="text-[13px] leading-5 text-text-secondary">{`${absent.title}.`}</p>
        ) : (
          <div className="space-y-4">
            {wide ? (
              <Figures>
                {main}
                {more}
              </Figures>
            ) : (
              <>
                <Figures>{main}</Figures>
                <Figures>{more}</Figures>
              </>
            )}
            {supplied !== null && borrowed !== null && (
              <div className="max-w-[560px]">
                <p className="mb-1.5 text-[13px] leading-5">{`How much of the deposits is lent out? ${pctText(borrowed / supplied)}`}</p>
                <SplitBar parts={[{ value: borrowed, tone: "hip3" }, { value: supplied - borrowed, tone: "muted" }]} />
                <p className="mt-1.5 text-[12px] leading-4 text-text-secondary">{`${usdText(borrowed)} lent out of ${usdText(supplied)} deposited. The TVL is what is left.`}</p>
              </div>
            )}
          </div>
        )
      )}
    </Panel>
  );
}
