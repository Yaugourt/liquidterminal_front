"use client";

import { useMemo } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { DotKey, DotRows, TickKey, type DotLane, type DotPoint } from "@/components/socle/charts/DotRows";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill, ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import { BarCell, RankBar } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { BuilderCodesRankedRow } from "@/services/builder-codes";
import { pctText } from "../../hip3/shared/labels";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { useIsPhone } from "../../perpetuals/shared/checkup/PhoneFold";
import type { BlockPanelProps } from "../../perpetuals/shared/read";
import { AppName } from "../shared/AppName";
import { builderLabel } from "../shared/BuilderCell";
import { BAR_ROW } from "../shared/CostPanel";
import { fullCountText, usdText } from "../shared/labels";
import { appBp, heldScale, LEAST_USERS, perUserRows, rateBins, rateLines, sizeLanes, type RateLine, type SizeLane } from "../shared/ratios";
import { bpText, onTenThousand, rateText } from "../trends/rates";
import { medianOf } from "../trends/model";

interface RatioPanelProps {
  rows: readonly BuilderCodesRankedRow[];
  /** "the 100 listed, 24 hours": whose rows, over which window. */
  population: string;
  /** The measure that chose them, in words: "builder fees". */
  rankedBy: string;
  state: BlockPanelProps;
}

/** Rows of a ranked list: more of them in Charts, where they have the page. */
export const useBarRows = () => (usePanelView() === "charts" ? 20 : 10);
/** Under this many apps a comparison says nothing. */
const LEAST_APPS = 5;
const tooFew = (state: BlockPanelProps, count: number): BlockPanelProps => (state.status !== "loading" && state.status !== "error" && count < LEAST_APPS ? { ...state, status: "empty" } : state);

/** Which app earns the most from each user: its builder fees over its own users. An app with few users is left out: it would tell of one wallet. */
export function PerUserPanel({ rows, population, rankedBy, state }: RatioPanelProps) {
  const shown = useBarRows();
  const all = useMemo(() => perUserRows(rows), [rows]);
  const scale = useMemo(() => heldScale(all.map((entry) => entry.value)), [all]);
  const median = useMemo(() => medianOf(all.map((entry) => entry.value)), [all]);
  const first = all[0] ?? null;
  const left = rows.length - all.length;
  return (
    <Panel
      id="builder-codes-per-user"
      title="Which app earns most per user?"
      suffix={population}
      capture={{ filename: "builder-codes-fees-per-user", claim: first && median !== null ? `The median app earns ${usdText(median)} from each user, the first one ${usdText(first.value)}.` : undefined }}
      figures={
        first &&
        median !== null && (
          <Figures>
            <Figure label="Median app" value={usdText(median)} sub="in builder fees per user" />
            <Figure label="Most" size="sm" value={usdText(first.value)} sub={`${fullCountText(first.row.users)} users`} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: `The largest by ${rankedBy}, with ${LEAST_USERS} users or more${left > 0 ? `: ${left} left out` : ""}` },
            { label: "An average: a few large wallets can make most of it" },
            ...(scale.held > 0 ? [{ label: `${scale.held} past the scale, held at the edge` }] : []),
          ]}
        />
      }
      emptyLabel={`Too few apps with ${LEAST_USERS} users in this window`}
      skeletonSize={shown}
      {...tooFew(state, all.length)}
    >
      <RankBar
        caption="Builder fees per user, by app"
        head={["App", "", "Per user"]}
        max={scale.max}
        rowHeight={BAR_ROW}
        rows={all.slice(0, shown).map(({ row, value }) => ({ id: row.address, label: <AppName row={row} />, segments: [{ value: Math.min(value, scale.max), tone: "hip3" as const }], value: usdText(value) }))}
      />
    </Panel>
  );
}

const LAST_BP = 10;
const binText = (from: number) => (from === LAST_BP ? `${LAST_BP}+` : `${from}-${from + 1}`);

type ListedLine = RateLine<BuilderCodesRankedRow>;

const CHARGE_COLUMNS: DataTableColumn<ListedLine>[] = [
  { id: "rate", header: "App fee", width: "minmax(104px,auto)", cell: rateText },
  { id: "apps", header: "Apps", width: "minmax(36px,auto)", numeric: true, cell: (line) => fullCountText(line.count) },
  { id: "bar", header: "", width: "minmax(80px,1fr)", captureHide: true, cell: (line) => <BarCell segments={[{ value: line.volume ?? 0, tone: "hip3" }]} max={1} /> },
  { id: "volume", header: "Of listed volume", width: "minmax(96px,auto)", numeric: true, cell: (line) => (line.volume === null ? <NoData reason="No volume" /> : pctText(line.volume)) },
  { id: "fees", header: "Builder fees", width: "minmax(88px,auto)", numeric: true, cell: (line) => usdText(line.fees) },
  { id: "perUser", header: "Fees per user", width: "minmax(96px,auto)", numeric: true, cell: (line) => (line.perUser === null ? <NoData reason={`No app with ${LEAST_USERS} users at this rate`} /> : usdText(line.perUser)) },
  { id: "first", header: "Earns most", width: "minmax(168px,auto)", cell: (line) => <AppName row={line.first} /> },
];

/**
 * What the apps charge: how many of them take 0 to 1 bp of what their users trade, 1 to 2, and so on. One app counts as
 * one, whatever its size. In Tables, the same classes with what their apps carry: many small ones can share a rate that
 * moves little money.
 */
export function ChargePanel({ rows, population, rankedBy, state }: RatioPanelProps) {
  const tables = usePanelView() === "tables";
  const { bins, median, read } = useMemo(() => rateBins(rows, LAST_BP), [rows]);
  const most = bins.reduce((best, bin) => (bin.rows.length > best.rows.length ? bin : best), bins[0]);
  const lines = useMemo(() => rateLines(bins), [bins]);
  return (
    <Panel
      id="builder-codes-charge"
      title="What do most apps charge?"
      suffix={population}
      capture={{ filename: "builder-codes-what-apps-charge", claim: median !== null ? `The median app charges ${bpText(median)}, ${onTenThousand(median)}.` : undefined }}
      figures={
        median !== null && (
          <Figures>
            <Figure label="Median app" value={bpText(median)} sub={onTenThousand(median)} />
            <Figure label="Most common" size="sm" value={`${binText(most.from)} bp`} sub={`${most.rows.length} of ${read} apps`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: `The largest by ${rankedBy}` }, { label: "The average paid, not the rate an app posts" }, ...(tables ? [{ label: `Fees per user: the median app with ${LEAST_USERS} users or more` }] : [{ label: "One app counts as one" }]), { label: "Past 10 bp: apps that also charge on spot" }]} />}
      emptyLabel="Too few apps to compare"
      skeleton="block"
      reserveHeight={BAR_ROW * 11}
      {...tooFew(state, read)}
    >
      <ChartPart>
        <ChartFill height={BAR_ROW * 11}>
          {(height) => (
            <Bars
              height={height}
              from="start"
              whole
              label="Number of apps by builder fee, in basis points of the volume"
              axisText={(value) => String(value)}
              slotText={(index) => binText(index)}
              valueText={(value) => String(value)}
              bars={bins.map((bin) => ({ key: String(bin.from), value: bin.rows.length }))}
              tip={(index) => {
                const bin = bins[index];
                const names = [...bin.rows].sort((a, b) => b.builderFees - a.builderFees).slice(0, 4);
                return (
                  <>
                    <TipTitle>{index === LAST_BP ? `More than ${LAST_BP} bp` : `${index} to ${index + 1} bp, up to $${index + 1} on $10,000`}</TipTitle>
                    <TipLine>
                      <TipFigure label={bin.rows.length === 1 ? "App" : "Apps"} value={String(bin.rows.length)} />
                      {names.length > 0 && <span className="text-text-secondary">{`${names.map(builderLabel).join(", ")}${bin.rows.length > names.length ? "…" : ""}`}</span>}
                    </TipLine>
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      </ChartPart>
      {tables && (
        <TablePart>
          <DataTable caption="The apps by the fee they charge" columns={CHARGE_COLUMNS} phoneColumns={["rate", "apps", "volume"]} rows={lines} rowId={(line) => String(line.from)} rowHeight={32} captureRows={11} />
        </TablePart>
      )}
    </Panel>
  );
}

const LOG = Math.log10;
/** "$1K": a mark of the scale, each one ten times the last. */
const sizeTick = (power: number) => (Number.isInteger(power) ? formatUsdAxis(10 ** power) : "");
/** What `DotRows` keeps over and under its lanes. */
const DOT_FRAME = 44;

type ListedLane = SizeLane<BuilderCodesRankedRow>;
const sizesOf = (lane: ListedLane) => lane.rows.map((entry) => entry.size);
const SIZE_COLUMNS: DataTableColumn<ListedLane>[] = [
  { id: "group", header: "Apps by volume", width: "minmax(96px,1fr)", cell: (lane) => lane.label },
  { id: "apps", header: "Apps", width: "minmax(48px,auto)", numeric: true, cell: (lane) => fullCountText(lane.rows.length) },
  { id: "least", header: "Smallest", width: "minmax(64px,auto)", numeric: true, cell: (lane) => usdText(Math.min(...sizesOf(lane))) },
  { id: "median", header: "Median", width: "minmax(64px,auto)", numeric: true, cell: (lane) => (lane.median === null ? <NoData reason="No app" /> : usdText(lane.median)) },
  { id: "most", header: "Largest", width: "minmax(64px,auto)", numeric: true, cell: (lane) => usdText(Math.max(...sizesOf(lane))) },
];

/**
 * Big trades or small ones: the average fill of each app on a scale where each step is ten times the last, the apps in
 * three groups by volume. In Tables, the three groups in figures, as short as the panel it stands beside.
 */
export function FillSizePanel({ rows, population, rankedBy, state }: RatioPanelProps) {
  const tables = usePanelView() === "tables";
  const phone = useIsPhone();
  const lanes = useMemo(() => sizeLanes(rows), [rows]);
  const all = useMemo(() => lanes.flatMap((lane) => lane.rows), [lanes]);
  const median = useMemo(() => medianOf(all.map((entry) => entry.size)), [all]);
  const sizes = all.map((entry) => LOG(entry.size));
  const domain: [number, number] = sizes.length > 0 ? [Math.floor(Math.min(...sizes)), Math.ceil(Math.max(...sizes) + 0.02)] : [1, 4];
  const drawn: DotLane[] = lanes.map((lane) => ({
    id: lane.id,
    label: lane.label,
    points: lane.rows.map(({ row, size }) => ({ id: row.address, value: LOG(size), tone: "accent" as const })),
    mark: lane.median === null ? null : LOG(lane.median),
    value: lane.median === null ? "" : usdText(lane.median),
  }));
  const of = (point: DotPoint) => all.find((entry) => entry.row.address === point.id);
  const largest = lanes[0]?.median ?? null;
  return (
    <Panel
      id="builder-codes-fill-size"
      title="Big trades or small ones?"
      suffix={population}
      capture={{ filename: "builder-codes-fill-size", claim: median !== null ? `The average fill of the median app is ${usdText(median)}.` : undefined }}
      figures={
        median !== null && !tables && (
          <Figures>
            <Figure label="Median app" value={usdText(median)} sub="per fill, on average" />
            <Figure label="Largest 10 by volume" size="sm" value={largest === null ? <NoData reason="No app was listed" /> : usdText(largest)} sub="median of the ten" />
          </Figures>
        )
      }
      legend={
        tables ? (
          <Legend items={[{ label: "Average fill of an app: its volume over its fills" }, { label: "One order can make several fills" }]} />
        ) : (
          <>
            <DotKey tone="accent">One app: its volume over its fills</DotKey>
            <TickKey>Median of the group</TickKey>
            <Legend items={[{ label: `The largest by ${rankedBy}` }, { label: "One order can make several fills" }, { label: "Each step is ten times the last" }]} />
          </>
        )
      }
      emptyLabel="Too few apps to compare"
      skeleton="block"
      reserveHeight={tables ? 152 : BAR_ROW * 11}
      {...tooFew(state, all.length)}
    >
      <ChartPart>
        <ChartFill height={BAR_ROW * 11}>
          {(height) => (
            <DotRows
              lanes={drawn}
              domain={domain}
              formatTick={sizeTick}
              labelWidth={phone ? 84 : 96}
              valueWidth={phone ? 54 : 64}
              valueHead="Median"
              laneHeight={Math.floor((height - DOT_FRAME) / Math.max(1, drawn.length))}
              label="Average size of a fill, one dot an app, the apps in three groups by volume"
              describe={(lane, point) => `${builderLabel(of(point)?.row ?? { address: point.id, name: { text: null, source: null, withheld: false } })}, ${lane.label}: ${usdText(10 ** point.value)} a fill`}
              tip={(lane, point) => {
                const entry = of(point);
                if (!entry) return null;
                const rate = appBp(entry.row);
                return (
                  <>
                    <TipTitle>{builderLabel(entry.row)}</TipTitle>
                    <TipLine>
                      <TipFigure label="Per fill" value={usdText(entry.size)} />
                      <TipFigure label="Volume" value={usdText(entry.row.volume)} />
                      {rate !== null && <TipFigure label="Charges" value={bpText(rate)} />}
                    </TipLine>
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      </ChartPart>
      {tables && (
        <TablePart>
          <DataTable caption="The average fill of the apps, in three groups by volume" columns={SIZE_COLUMNS} phoneColumns={["group", "median", "most"]} rows={lanes} rowId={(lane) => lane.id} rowHeight={38} captureRows={3} />
        </TablePart>
      )}
    </Panel>
  );
}
