"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import { BarCell, RankBar } from "@/components/socle/RankBar";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import type { BuilderCodesOverview, BuilderCodesTopBuilders, BuilderRow } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { AppName } from "../../shared/AppName";
import { BuilderCell, builderLabel } from "../../shared/BuilderCell";
import { BAR_ROW } from "../../shared/CostPanel";
import { countText, fullCountText, reasonText, usdText } from "../../shared/labels";
import { TOP_MEASURES, type TopMeasure } from "../model";
import type { BuilderCodesRead } from "../read";

const pick = (answer: BuilderCodesOverview) => answer.topBuilders;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: BuilderCodesTopBuilders) => [data.builderFees, data.volume, data.users].every((list) => list === null || list.rows.length === 0);
const isPartial = (data: BuilderCodesTopBuilders) => [data.builderFees, data.volume, data.users].some((list) => list === null);
const OPTIONS = TOP_MEASURES.map(({ value, label }) => ({ value, label }));

/**
 * The ten largest builders of the last 24 hours by builder fees, by volume or by users: three rankings sorted by the data
 * source itself (never a re-sort of a shorter list), all in the answer, so the switch reads nothing. The head figure is
 * the top ten's sum and its part of the 24 hour total, given only when the ranking and the total were read in the same
 * minute; users are counted per builder and never added up, so that ranking has no sum. Bars alone in Charts, the table
 * (which carries the same bar) everywhere else.
 */
export function TopBuildersPanel({ read }: { read: BuilderCodesRead }) {
  const phone = useIsPhone();
  const charts = usePanelView() === "charts";
  const [measure, setMeasure] = useState<TopMeasure>("builderFees");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty, isPartial });
  const data = read.data?.topBuilders.data ?? null;
  const list = data ? data[measure] : null;
  const rows = useMemo(() => list?.rows ?? [], [list]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const words = TOP_MEASURES.find((entry) => entry.value === measure)?.words ?? measure;
  const rank = (row: BuilderRow) => rows.indexOf(row) + 1;

  const longest = useMemo(() => Math.max(1, ...rows.map((row) => row[measure] ?? 0)), [rows, measure]);

  const columns = useMemo(() => {
    const all: FitColumn<BuilderRow>[] = [
      { id: "rank", header: "#", width: track(28), need: 28, fold: 0, numeric: true, cell: (row) => String(rows.indexOf(row) + 1) },
      { id: "builder", header: "Builder", width: track(260), need: 260, fold: 0, cell: (row) => <BuilderCell row={row} /> },
      { id: "bar", header: "", width: track(80, true), need: 80, fold: 9, captureHide: true, cell: (row) => <BarCell segments={[{ value: row[measure] ?? 0, tone: "hip3" }]} max={longest} /> },
      { id: "builderFees", header: "Builder fees", width: track(96), need: 96, fold: 0, numeric: true, cell: (row) => usdText(row.builderFees) },
      { id: "volume", header: "Volume", width: track(120), need: 120, fold: 0, numeric: true, cell: (row) => usdText(row.volume) },
      { id: "users", header: "Users", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => fullCountText(row.users) },
      { id: "fills", header: "Fills", width: track(72), need: 72, fold: 2, numeric: true, cell: (row) => countText(row.fills) },
      { id: "markets", header: "Markets", width: track(68), need: 68, fold: 1, numeric: true, cell: (row) => fullCountText(row.markets) },
    ];
    return fitColumns(all, phone ? 0 : boxWidth);
  }, [rows, measure, longest, phone, boxWidth]);

  const tip = (row: BuilderRow) => (
    <>
      <TipTitle>{builderLabel(row)}</TipTitle>
      <TipLine>
        <TipFigure label="Builder fees" value={usdText(row.builderFees)} />
        <TipFigure label="Total fees" value={usdText(row.totalFees)} />
      </TipLine>
      <TipLine>
        <TipFigure label="Fills" value={countText(row.fills)} />
        <TipFigure label="Markets" value={fullCountText(row.markets)} />
      </TipLine>
    </>
  );

  const sum = list?.sum ?? null;
  const share = list?.share ?? null;
  const claim = sum?.value != null && share?.value != null ? `The ten largest builders by ${words} hold ${pctText(share.value)} of all builder ${measure === "volume" ? "volume" : "fees"} in 24 hours.` : undefined;
  const missing = data !== null && list === null;

  return (
    <Panel
      id="builder-codes-top"
      title="Top builders"
      suffix={`last 24 hours, by ${words}`}
      control={<PanelSegment label="Sort by" options={OPTIONS} value={measure} onChange={setMeasure} />}
      capture={{ filename: "builder-codes-top", claim }}
      figures={
        list && (
          <Figures>
            <Figure
              label={measure === "users" ? "Users of the top 10" : `${measure === "volume" ? "Volume" : "Builder fees"} of the top 10`}
              value={sum === null || sum.value === null ? <NoData reason={reasonText(sum?.reason)} /> : usdText(sum.value)}
              sub={share?.value != null ? `${pctText(share.value)} of all builders, 24h` : <NoData reason={reasonText(share?.reason)} />}
            />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Sorted by the data source" }, { label: "Name: the builder code registered for the address" }, { label: "Users are counted per builder, never added up" }]} />}
      emptyLabel={missing ? reasonText("BUILDER_CODES_RANKING_NOT_READ") : "No builder in the last 24 hours"}
      skeletonSize={10}
      reserveHeight={440}
      {...state}
    >
      {missing ? (
        <p className="px-4 py-6 text-[14px] text-text-secondary">This ranking could not be read. The switch above leads to the two others.</p>
      ) : charts ? (
        <RankBar
          caption={`The ten largest builders by ${words} in the last 24 hours`}
          head={["App", "", TOP_MEASURES.find((entry) => entry.value === measure)?.label ?? ""]}
          rowHeight={BAR_ROW}
          rows={rows.map((row) => ({ id: row.address, label: <AppName row={row} />, segments: [{ value: row[measure] ?? 0, tone: "hip3" as const }], value: measure === "users" ? fullCountText(row.users) : usdText(row[measure]) }))}
        />
      ) : phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.address}
          title="Top builders"
          description={`The ten largest builders by ${words} in the last 24 hours.`}
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <span className="mono shrink-0 text-text-secondary">{rank(row)}</span>
                  <BuilderCell row={row} />
                </>
              }
              values={[
                <CardValue key="f" label="Builder fees" value={usdText(row.builderFees)} />,
                <CardValue key="v" label="Volume" value={usdText(row.volume)} />,
                <CardValue key="u" label="Users" value={fullCountText(row.users)} />,
              ]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption={`The ten largest builders by ${words} in the last 24 hours`} columns={columns} rows={rows} rowId={(row) => row.address} rowHeight={38} rowTip={tip} captureRows={10} emptyLabel="No builder in the last 24 hours" />
        </div>
      )}
    </Panel>
  );
}
