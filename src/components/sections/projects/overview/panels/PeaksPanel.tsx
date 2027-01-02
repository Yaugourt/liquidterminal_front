"use client";

import { useMemo } from "react";
import { DotKey, DotRows, type DotLane } from "@/components/socle/charts/DotRows";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { ProjectsHistory, ProjectsOverview } from "@/services/projects";
import { pctText } from "../../../hip3/shared/labels";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dayText, INDEX_LABEL, projectsText, usdText } from "../../shared/labels";
import { cutName } from "../../shared/names";
import { peaksView } from "../figures";
import type { ProjectsRead } from "../read";

export const PEAKS_TITLE = "How far is each one from its best day?";
const pick = (answer: ProjectsOverview) => answer.history;
const NO_FOOT_SOURCE = [] as const;
const isEmpty = (data: ProjectsHistory) => data.peaks.length === 0;

/** Each project's TVL on the last stored day as a part of its own best stored day. In dollars, so a fall of HYPE pulls every dot left: the legend says it. */
export function PeaksPanel({ read }: { read: ProjectsRead }) {
  const phone = useIsPhone();
  const most = usePanelView() === "charts" ? 15 : 10;
  const state = useBlockPanel(read, pick, { expected: NO_FOOT_SOURCE, isEmpty });
  const data = read.data?.history.data ?? null;
  const view = useMemo(() => (data ? peaksView(data, most) : null), [data, most]);
  const lanes = (view?.rows ?? []).map((row): DotLane => ({ id: String(row.projectId), label: cutName(row.title, phone ? 14 : 20), points: [{ id: "now", value: row.share, tone: "accent", radius: 5 }], mark: null, value: pctText(row.share) }));
  const rowOf = (lane: DotLane) => view?.rows.find((row) => String(row.projectId) === lane.id);
  return (
    <Panel
      id="projects-peaks"
      title={PEAKS_TITLE}
      suffix={data ? dayText(data.to) : "last stored day"}
      capture={{ filename: "projects-from-best-day", claim: view && view.median !== null ? `The median project holds ${pctText(view.median)} of what it held on its best day on Hyperliquid, in dollars, by a third-party index.` : undefined }}
      figures={
        data &&
        view &&
        view.median !== null && (
          <Figures>
            <Figure label="Median project" value={pctText(view.median)} sub="of its best day" />
            <Figure label="Under half of it" size="sm" value={`${formatCount(view.half)} of ${formatCount(data.peaks.length)}`} sub="projects" />
          </Figures>
        )
      }
      legend={
        <>
          <DotKey tone="accent">{`TVL ${data ? `on ${dayText(data.to)}` : "on the last stored day"}, as a part of its best day`}</DotKey>
          <Legend
            items={[
              { label: "In dollars: HYPE's price moves it too" },
              ...(view && data && view.rows.length < data.peaks.length ? [{ label: `The ${view.rows.length} largest of ${projectsText(data.peaks.length)}` }] : []),
              ...(data && data.underFloor > 0 ? [{ label: `${formatCount(data.underFloor)} never held ${usdText(data.floorUsd)}` }] : []),
              { label: `Source: ${INDEX_LABEL.toLowerCase()}, one figure a day kept by us` },
            ]}
          />
        </>
      }
      emptyLabel="No project has a stored day"
      skeleton="block"
      reserveHeight={360}
      {...state}
      source={NO_FOOT_SOURCE}
    >
      {data && view && (
        <DotRows
          lanes={lanes}
          domain={[0, 1]}
          formatTick={(value) => `${Math.round(value * 100)}%`}
          labelWidth={phone ? 104 : 150}
          valueWidth={phone ? 48 : 56}
          valueHead="Of best"
          laneHeight={phone ? 28 : 30}
          label={`TVL of ${view.rows.length} projects on ${dayText(data.to)}, each as a part of its own best day`}
          describe={(lane, point) => `${rowOf(lane)?.title ?? ""}: ${pctText(point.value)} of its best day`}
          tip={(lane) => {
            const row = rowOf(lane);
            if (!row) return null;
            return (
              <>
                <TipTitle>{row.title}</TipTitle>
                <TipLine>
                  <TipFigure label={dayText(data.to)} value={usdText(row.nowUsd)} />
                  <TipFigure label={`Best, ${dayText(row.peakDay)}`} value={usdText(row.peakUsd)} />
                </TipLine>
                <TipLine>{`Stored since ${dayText(row.firstDay)}`}</TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
