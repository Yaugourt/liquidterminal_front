"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatUsdExact } from "@/lib/formatters/numberFormatting";
import type { ProjectsMoveRow, ProjectsMoves, ProjectsOverview } from "@/services/projects";
import { changeText } from "../../../hip3/shared/labels";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { dayText, INDEX_LABEL, projectsText, usdText } from "../../shared/labels";
import { againstHype, BESIDE_HYPE, movesView } from "../model";
import type { ProjectsRead } from "../read";

const pick = (answer: ProjectsOverview) => answer.moves;
// Two sources, and the foot can name only one of them (it prints the names of the kit's list, and no third party is in it).
// So the foot names none and the legend says both, as in "By value deposited".
const NO_FOOT_SOURCE = [] as const;
const isEmpty = (data: ProjectsMoves) => data.rows.length === 0;
/** The lanes a phone has room for: the largest by value. */
const PHONE_ROWS = 12;
/** How close to HYPE counts as moving with it, in points. */
const NEAR = Math.round(BESIDE_HYPE * 100);
/** The longest name a lane has room for; the tip gives it whole. */
const NAME_MAX = { phone: 14, screen: 22 };
const cut = (title: string, max: number) => (title.length > max ? `${title.slice(0, max - 1)}\u2026` : title);

/** The same changes as rows, the largest project first: both ends in dollars, then what is left once HYPE's own change is taken out. */
function MovesTable({ data }: { data: ProjectsMoves }) {
  const phone = useIsPhone();
  const rows = useMemo(() => [...data.rows].sort((a, b) => b.toUsd - a.toUsd), [data]);
  const columns: DataTableColumn<ProjectsMoveRow>[] = [
    { id: "project", header: "Project", width: "minmax(0,1fr)", cell: (row) => <span title={row.title}>{row.title}</span> },
    { id: "from", header: dayText(data.from), width: "minmax(96px,auto)", numeric: true, cell: (row) => usdText(row.fromUsd) },
    { id: "to", header: dayText(data.to), width: "minmax(96px,auto)", numeric: true, cell: (row) => usdText(row.toUsd) },
    { id: "change", header: "Change", width: "minmax(72px,auto)", numeric: true, cell: (row) => changeText(row.change) },
    { id: "hype", header: "In HYPE", width: "minmax(72px,auto)", numeric: true, cell: (row) => changeText(againstHype(row.change, data.hype.change)) },
  ];
  return <DataTable caption={`Change of the TVL of each project over ${data.days} days`} columns={phone ? columns.filter((column) => column.id !== "from" && column.id !== "to") : columns} rows={rows} rowId={(row) => String(row.projectId)} rowHeight={32} pageSize={25} captureRows={14} />;
}

/**
 * The change of each project's value on Hyperliquid over 30 days, a dot, against the change of HYPE itself, the same tick on
 * every lane. TVL is in dollars, so a deposit made in HYPE moves with its price and nobody moved: a dot beside the tick says
 * that and nothing more. A deposit in stablecoins does not follow HYPE: such a project is read against zero. The dots carry no
 * colour of gain or loss, because the page does not know which of the two a project holds. In Tables, the same as rows.
 */
export function MovesPanel({ read }: { read: ProjectsRead }) {
  const phone = useIsPhone();
  const tables = usePanelView() === "tables";
  const state = useBlockPanel(read, pick, { expected: NO_FOOT_SOURCE, isEmpty });
  const data = read.data?.moves.data ?? null;
  const view = useMemo(() => (data && data.rows.length > 0 ? movesView(data, phone ? PHONE_ROWS : undefined) : null), [data, phone]);
  const lanes = useMemo(
    () =>
      (view?.rows ?? []).map(
        (row): DotLane => ({
          id: String(row.projectId),
          label: cut(row.title, phone ? NAME_MAX.phone : NAME_MAX.screen),
          points: [{ id: "change", value: row.change, tone: "accent", radius: 5 }],
          mark: data?.hype.change ?? null,
          value: changeText(row.change),
        })
      ),
    [view, data, phone]
  );
  const rowOf = (lane: DotLane) => view?.rows.find((row) => String(row.projectId) === lane.id);
  const claim = data && view ? `HYPE moved ${changeText(data.hype.change)} in ${data.days} days; ${formatCount(view.beside)} of ${projectsText(data.rows.length)} moved within ${NEAR} points of it, by a third-party index.` : undefined;
  const missing = data
    ? [
        ...(data.underFloor > 0 ? [`${formatCount(data.underFloor)} under ${usdText(data.floorUsd)} at the start`] : []),
        ...(data.withoutPoint > 0 ? [`${formatCount(data.withoutPoint)} without a figure on one of the two days`] : []),
        ...(data.notRead > 0 ? [`${formatCount(data.notRead)} not read`] : []),
      ]
    : [];
  return (
    <Panel
      id="projects-moves"
      title="Did deposits move, or only HYPE's price?"
      suffix={data ? `${dayText(data.from)} to ${dayText(data.to)}` : "30 days"}
      capture={{ filename: "projects-deposits-or-price", claim }}
      figures={
        data &&
        view && (
          <Figures>
            <Figure label={`HYPE, ${data.days} days`} value={changeText(data.hype.change)} sub={`${formatUsdExact(data.hype.fromUsd, 2)} to ${formatUsdExact(data.hype.toUsd, 2)}`} />
            <Figure label="Moved with HYPE" value={`${formatCount(view.beside)} of ${formatCount(data.rows.length)}`} sub={`within ${NEAR} points`} />
            <Figure label="Gained more than HYPE" value={`${formatCount(view.above)} of ${formatCount(data.rows.length)}`} sub="projects" />
            <Figure label="Lost value" value={`${formatCount(view.under)} of ${formatCount(data.rows.length)}`} sub="projects, in dollars" />
          </Figures>
        )
      }
      legend={
        <>
          {!tables && <DotKey tone="accent">Change of a project&apos;s TVL on Hyperliquid</DotKey>}
          {!tables && <TickKey>Change of HYPE</TickKey>}
          <Legend
            items={[
              { label: tables ? "In HYPE: the change once HYPE's own is taken out" : "Stablecoin deposits do not follow HYPE: read them against 0%" },
              ...(!tables && view && data && view.rows.length < data.rows.length ? [{ label: `The ${formatCount(view.rows.length)} largest of ${formatCount(data.rows.length)}` }] : []),
              ...(!tables && view && view.past > 0 ? [{ label: `${formatCount(view.past)} past the scale, held at the edge` }] : []),
              ...(missing.length > 0 ? [{ label: `Not listed: ${missing.join(", ")}` }] : []),
              { label: `Source: Hyperliquid for HYPE's price, ${INDEX_LABEL.toLowerCase()} for the TVL, not measured by Liquid Terminal` },
            ]}
          />
        </>
      }
      emptyLabel="No linked project had enough value 30 days ago"
      skeleton="block"
      reserveHeight={520}
      {...state}
      source={NO_FOOT_SOURCE}
    >
      {data && tables && <MovesTable data={data} />}
      {data && view && !tables && (
        <DotRows
          lanes={lanes}
          domain={view.domain}
          reference={0}
          formatTick={(value) => (Math.abs(value) < 1e-9 ? "0%" : changeText(value).replace(".0%", "%"))}
          labelWidth={phone ? 104 : 168}
          valueWidth={phone ? 56 : 72}
          valueHead={`${data.days} days`}
          laneHeight={phone ? 28 : 26}
          label={`Change of the TVL of ${view.rows.length} projects over ${data.days} days, against the change of HYPE, ${changeText(data.hype.change)}`}
          describe={(lane, point) => `${rowOf(lane)?.title ?? ""}: ${changeText(point.value)}, HYPE ${changeText(data.hype.change)}`}
          tip={(lane) => {
            const row = rowOf(lane);
            if (!row) return null;
            return (
              <>
                <TipTitle>{row.title}</TipTitle>
                <TipLine>
                  <TipFigure label={dayText(data.from)} value={usdText(row.fromUsd)} />
                  <TipFigure label={dayText(data.to)} value={usdText(row.toUsd)} />
                  <TipFigure label="Change" value={changeText(row.change)} />
                </TipLine>
                <TipLine>
                  <TipFigure label="HYPE" value={changeText(data.hype.change)} />
                  <TipFigure label="Change counted in HYPE" value={changeText(againstHype(row.change, data.hype.change))} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
