"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectPage } from "@/services/projects";
import { changeText } from "../../hip3/shared/labels";
import type { ReadState } from "../../perpetuals/shared/read";
import { useBlockPanel } from "../../perpetuals/shared/useBlockPanel";
import { Gap } from "../shared/Gap";
import { STATE_TEXT } from "../shared/IndexCell";
import { GAP_TEXT, GAP_TITLE, usdText } from "../shared/labels";

const pick = (answer: ProjectPage) => answer.index;
// The figures are a third party's: no source of ours in the foot, the legend says where they come from.
const EXPECTED = [] as const;

/**
 * The figures a third-party index gives a linked project, each with its scope written: on Hyperliquid only. The rank says
 * among what. A row without a figure says why in one line; nothing is shown as a fact of ours.
 */
export function IndexPanel({ read }: { read: ReadState<ProjectPage> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: () => false });
  const data = read.data?.index.data ?? null;
  const index = data?.index ?? null;
  const absent = index && index.state !== "figures" ? STATE_TEXT[index.state] : null;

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
            <Figures>
              <Figure label="TVL on Hyperliquid" value={usdText(index.hlTvl)} sub={index.products !== null && index.products > 1 ? `${formatCount(index.products)} products in the index` : undefined} />
              <Figure
                label="Change, 7 days"
                size="sm"
                tone={index.change7d === null ? "neutral" : index.change7d < 0 ? "down" : "up"}
                value={index.change7d === null ? <Gap text={GAP_TEXT[index.change7dGap ?? "not_reported"]} title={GAP_TITLE[index.change7dGap ?? "not_reported"]} /> : changeText(index.change7d)}
              />
            </Figures>
            <Figures>
              <Figure label="Fees, 24 hours, on Hyperliquid" size="sm" value={index.fees24h === null ? <Gap text="not reported" title={GAP_TITLE.not_reported} /> : usdText(index.fees24h)} />
              {data.rank !== null && <Figure label="Rank by TVL" size="sm" value={formatCount(data.rank)} sub={`among ${formatCount(data.withTvl)} linked with a TVL`} />}
            </Figures>
          </div>
        )
      )}
    </Panel>
  );
}
