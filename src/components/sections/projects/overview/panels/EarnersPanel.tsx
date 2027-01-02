"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import { RankBar } from "@/components/socle/RankBar";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectsByValue, ProjectsOverview } from "@/services/projects";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { INDEX_LABEL, usdText } from "../../shared/labels";
import { cutName } from "../../shared/names";
import { EARN_FLOOR_USD, earnRows, medianOf } from "../figures";
import type { ProjectsRead } from "../read";

export const EARNERS_TITLE = "Who earns the most for its TVL?";
const pick = (answer: ProjectsOverview) => answer.byValue;
const NO_FOOT_SOURCE = [] as const;
const isEmpty = (data: ProjectsByValue) => earnRows(data.rows).rows.length < 3;
const BAR_ROW = 32;

/** The fees of a day over the TVL, both on Hyperliquid and both from the index. Said per million dollars, so a small project can be read beside a large one. */
export function EarnersPanel({ read }: { read: ProjectsRead }) {
  const shown = usePanelView() === "charts" ? 15 : 10;
  const state = useBlockPanel(read, pick, { expected: NO_FOOT_SOURCE, isEmpty });
  const data = read.data?.byValue.data ?? null;
  const view = useMemo(() => (data ? earnRows(data.rows) : null), [data]);
  const rows = view?.rows ?? [];
  const median = medianOf(rows.map((entry) => entry.perMillion));
  const first = rows[0] ?? null;
  const noTvl = data && view ? Math.max(0, data.withFees - view.withFees) : 0;
  const left = view
    ? [...(noTvl > 0 ? [`${formatCount(noTvl)} with fees and no TVL shown`] : []), ...(view.noFees > 0 ? [`${formatCount(view.noFees)} without fees in the index`] : []), ...(view.small > 0 ? [`${formatCount(view.small)} under ${usdText(EARN_FLOOR_USD)} of TVL`] : [])]
    : [];
  return (
    <Panel
      id="projects-earners"
      title={EARNERS_TITLE}
      suffix="last 24 hours"
      capture={{ filename: "projects-fees-per-million", claim: median !== null ? `The median project brings ${usdText(median)} in fees a day for each $1M of TVL on Hyperliquid, by a third-party index.` : undefined }}
      figures={
        first &&
        median !== null && (
          <Figures>
            <Figure label="Median project" value={usdText(median)} sub="in fees a day, per $1M of TVL" />
            <Figure label="Most" size="sm" value={usdText(first.perMillion)} sub={`on ${usdText(first.row.hlTvl)} of TVL`} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "Fees paid by users in one day: a busy day is not a month" },
            ...(rows.length > shown ? [{ label: `The first ${shown} of ${formatCount(rows.length)}` }] : []),
            ...(left.length > 0 ? [{ label: `Left out: ${left.join(", ")}` }] : []),
            { label: `Source: ${INDEX_LABEL.toLowerCase()}, not measured by Liquid Terminal` },
          ]}
        />
      }
      emptyLabel="Too few projects report both fees and a TVL"
      skeletonSize={10}
      reserveHeight={360}
      {...state}
      source={NO_FOOT_SOURCE}
    >
      <RankBar
        caption="Fees of a day per million dollars of TVL, by project"
        head={["Project", "", "Per $1M TVL"]}
        rowHeight={BAR_ROW}
        rows={rows.slice(0, shown).map(({ row, perMillion }) => ({ id: String(row.projectId), label: <span title={row.title}>{cutName(row.title, 22)}</span>, segments: [{ value: perMillion, tone: "hip3" as const }], value: usdText(perMillion) }))}
      />
    </Panel>
  );
}
