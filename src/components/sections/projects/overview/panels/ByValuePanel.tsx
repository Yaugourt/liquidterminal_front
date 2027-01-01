"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import { RankBar } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import type { ProjectsByValue, ProjectsIndexRow, ProjectsOverview } from "@/services/projects";
import { changeText } from "../../../hip3/shared/labels";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { Gap } from "../../shared/Gap";
import { GAP_TEXT, GAP_TITLE, INDEX_LABEL, LENDING_NOTE, usdText, weekNote } from "../../shared/labels";
import { cutName } from "../../shared/names";
import type { ProjectsRead } from "../read";

const pick = (answer: ProjectsOverview) => answer.byValue;
// The figures are a third party's: no source of ours is named in the foot, the legend says where they come from.
const EXPECTED = [] as const;
const isEmpty = (data: ProjectsByValue) => data.rows.length === 0;

const tvlCell = (row: ProjectsIndexRow) => usdText(row.hlTvl);
const changeCell = (row: ProjectsIndexRow) =>
  row.change7d === null ? (
    <Gap text={GAP_TEXT[row.change7dGap ?? "not_reported"]} title={GAP_TITLE[row.change7dGap ?? "not_reported"]} />
  ) : (
    <span className={cn(row.change7d < 0 ? "text-down" : row.change7d > 0 ? "text-up" : undefined)}>{changeText(row.change7d)}</span>
  );
const feesCell = (row: ProjectsIndexRow) => (row.fees24h === null ? <Gap text={GAP_TEXT.not_reported} title={GAP_TITLE.not_reported} /> : usdText(row.fees24h));

/** The name of a row and, under it, what the figure adds up when the index groups several products of one parent. */
function ProjectCell({ row, showCategory }: { row: ProjectsIndexRow; showCategory: boolean }) {
  const sub = [row.products !== null && row.products > 1 ? `${formatCount(row.products)} products in the index` : null, showCategory ? row.categories.join(", ") : null].filter(Boolean).join(" · ");
  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate leading-[18px]" title={row.title}>
        {row.title}
      </span>
      {sub && <span className="truncate text-[12px] leading-4 text-text-secondary">{sub}</span>}
    </span>
  );
}

/** The first of the list beside another panel, the bars half a page has room for, and every one of them in Tables. */
const ROWS = { both: 8, charts: 15, tables: 100 } as const;

/**
 * The linked projects by value deposited on Hyperliquid, as a third-party index reports it: a list sorted by one named
 * measure, never a ranking, so it carries no rank. Its scope is the projects linked to the index, not the ecosystem. When
 * the index adds up the products of a parent, the row says how many. An absent figure is written with its reason.
 * In Charts, one bar a project.
 */
export function ByValuePanel({ read }: { read: ProjectsRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.byValue.data ?? null;
  const view = usePanelView();
  const all = data?.rows.length ?? 0;
  const rows = useMemo(() => data?.rows.slice(0, ROWS[view]) ?? [], [data, view]);
  // A category badge that is the same on every row says nothing: it is written only when the rows differ.
  const showCategory = useMemo(() => new Set(rows.map((row) => row.categories.join(", "))).size > 1, [rows]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const list: FitColumn<ProjectsIndexRow>[] = [
      { id: "project", header: "Project", width: track(150, true), need: 150, fold: 0, cell: (row) => <ProjectCell row={row} showCategory={showCategory} /> },
      { id: "tvl", header: "TVL on Hyperliquid", width: track(128), need: 128, fold: 0, numeric: true, cell: tvlCell },
      { id: "change", header: "7 days", width: track(104), need: 104, fold: 2, numeric: true, cell: changeCell },
      { id: "fees", header: "Fees 24h", width: track(104), need: 104, fold: 1, numeric: true, cell: feesCell },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [showCategory, phone, boxWidth]);

  const tip = (row: ProjectsIndexRow) => (
    <>
      <TipTitle>{row.title}</TipTitle>
      <TipLine>
        <TipFigure label="TVL on Hyperliquid" value={usdText(row.hlTvl)} />
        {row.change7d !== null && <TipFigure label="7 days" value={changeText(row.change7d)} />}
        {row.fees24h !== null && <TipFigure label="Fees 24h on Hyperliquid" value={usdText(row.fees24h)} />}
      </TipLine>
    </>
  );

  const week = view === "charts" ? null : weekNote(data?.change7dTo);
  const top = rows[0];
  const claim = top && data ? `Among the ${formatCount(data.linked)} projects linked to a third-party index, ${formatCount(data.withTvl)} report a TVL on Hyperliquid.` : undefined;

  return (
    <Panel
      id="projects-by-value"
      title="By value deposited"
      suffix="third-party index"
      capture={{ filename: "projects-by-value", claim }}
      figures={
        data && (
          <Figures>
            <Figure label="With a TVL on Hyperliquid" value={formatCount(data.withTvl)} sub={`of ${formatCount(data.linked)} linked projects`} />
            <Figure label="With fees over 24 hours" size="sm" value={formatCount(data.withFees)} sub={`of ${formatCount(data.linked)} linked projects`} />
            {data.underFloor > 0 && <Figure label={`TVL under ${usdText(data.floorUsd)}`} size="sm" value={formatCount(data.underFloor)} sub="not shown" />}
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: `Source: ${INDEX_LABEL.toLowerCase()}, not measured by Liquid Terminal` },
            { label: rows.length < all ? `The ${rows.length} largest of ${formatCount(all)}, not added up` : "Sorted by TVL on Hyperliquid, not added up" },
            { label: "On Hyperliquid only" },
            { label: LENDING_NOTE },
            ...(week ? [{ label: week }] : []),
          ]}
        />
      }
      door={{ label: "Directory", href: "/projects/directory?data=index&sort=tvl" }}
      emptyLabel="No linked project reports a TVL"
      skeletonSize={10}
      reserveHeight={420}
      {...state}
    >
      {view === "charts" ? (
        <RankBar
          caption="Linked projects by TVL on Hyperliquid, third-party index"
          head={["Project", "", "TVL"]}
          rowHeight={32}
          rows={rows.map((row) => ({ id: String(row.projectId), label: <span title={row.title}>{cutName(row.title, 22)}</span>, segments: [{ value: row.hlTvl, tone: "hip3" as const }], value: usdText(row.hlTvl) }))}
        />
      ) : phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => String(row.projectId)}
          title="By value deposited, third-party index"
          description="The linked projects by TVL on Hyperliquid, as the third-party index reports it."
          card={(row) => (
            <PhoneCard
              head={<ProjectCell row={row} showCategory={showCategory} />}
              values={[<CardValue key="t" label="TVL on Hyperliquid" value={tvlCell(row)} />, <CardValue key="c" label="7 days" value={changeCell(row)} />, <CardValue key="f" label="Fees 24h" value={feesCell(row)} />]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Linked projects by TVL on Hyperliquid, third-party index" columns={columns} rows={rows} rowId={(row) => String(row.projectId)} rowHeight={38} rowTip={tip} captureRows={10} emptyLabel="No linked project reports a TVL" />
        </div>
      )}
    </Panel>
  );
}
