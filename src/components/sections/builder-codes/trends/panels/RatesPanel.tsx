"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { DataTable } from "@/components/socle/DataTable";
import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { BuilderCodesRates, BuilderCodesTrends } from "@/services/builder-codes";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { dateText } from "../../../hip3/shared/labels";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { BuilderCell, builderLabel } from "../../shared/BuilderCell";
import { usdText } from "../../shared/labels";
import { bpText, onTenThousand, ratesView } from "../rates";
import { FILES_SOURCES, type TrendsRead } from "../read";

const pick = (answer: BuilderCodesTrends) => answer.rates;
const isEmpty = (data: BuilderCodesRates) => data.builders.length === 0;
/** The longest name a lane has room for; the tip gives it whole. */
const NAME_MAX = 14;

type RateRow = ReturnType<typeof ratesView>["rows"][number];

/** The same builders as rows, the cheapest first: what each takes on its median day, its lowest and highest one. */
function RatesTable({ rows }: { rows: readonly RateRow[] }) {
  const phone = useIsPhone();
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const sorted = useMemo(() => [...rows].sort((a, b) => a.medianBp - b.medianBp), [rows]);
  if (phone) {
    return (
      <PhoneCards
        rows={sorted}
        rowId={(row) => row.address}
        title="What each app charges"
        description="The builder fee of the largest apps in basis points, the cheapest first."
        card={(row) => <PhoneCard head={<BuilderCell row={row} />} values={[<CardValue key="m" label="Median day" value={bpText(row.medianBp, 2)} />, <CardValue key="l" label="Lowest" value={bpText(row.low, 2)} />, <CardValue key="h" label="Highest" value={bpText(row.high, 2)} />]} />}
      />
    );
  }
  const columns: FitColumn<RateRow>[] = [
    { id: "builder", header: "Builder", width: track(260, true), need: 260, fold: 0, cell: (row) => <BuilderCell row={row} /> },
    { id: "median", header: "Median day", width: track(88), need: 88, fold: 0, numeric: true, cell: (row) => bpText(row.medianBp, 2) },
    { id: "ten", header: "On $10,000", width: track(88), need: 88, fold: 5, numeric: true, cell: (row) => `$${row.medianBp.toFixed(2)}` },
    { id: "low", header: "Lowest day", width: track(88), need: 88, fold: 1, numeric: true, cell: (row) => bpText(row.low, 2) },
    { id: "high", header: "Highest day", width: track(88), need: 88, fold: 1, numeric: true, cell: (row) => bpText(row.high, 2) },
    { id: "days", header: "Days", width: track(56), need: 56, fold: 4, numeric: true, cell: (row) => String(row.days) },
    { id: "fees", header: "Builder fees", width: track(96), need: 96, fold: 2, numeric: true, cell: (row) => usdText(row.fees) },
    { id: "volume", header: "Volume", width: track(88), need: 88, fold: 3, numeric: true, cell: (row) => usdText(row.volume) },
  ];
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="Builder fee rate of the largest builders, the cheapest first" columns={fitColumns(columns, width)} rows={sorted} rowId={(row) => row.address} rowHeight={32} captureRows={12} />
    </div>
  );
}

/**
 * What each app takes on top of the exchange's fee: one dot a day per builder, its builder fees over the volume of the same
 * fills. A builder that never moves is one point; one that spreads charges several rates, or trades spot some days. Always the
 * last 30 days: the question is what it charges now, whatever the range of the page. In Tables, one row per builder.
 */
export function RatesPanel({ read }: { read: TrendsRead }) {
  const phone = useIsPhone();
  const tables = usePanelView() === "tables";
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const data = read.data?.rates.data ?? null;
  const view = useMemo(() => (data && data.builders.length > 0 ? ratesView(data) : null), [data]);
  const lanes = useMemo(
    () =>
      (view?.rows ?? []).map((row): DotLane => {
        const name = builderLabel(row);
        return {
          id: row.address,
          label: name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1)}\u2026` : name,
          points: row.bp.flatMap((value, index) => (value === null ? [] : [{ id: String(index), value, tone: "accent" as const, radius: 3.5 }])),
          mark: row.medianBp,
          value: bpText(row.medianBp),
        };
      }),
    [view]
  );
  const rowOf = (lane: DotLane) => view?.rows.find((row) => row.address === lane.id);
  const nameOf = (lane: DotLane) => {
    const row = rowOf(lane);
    return row ? builderLabel(row) : lane.label;
  };
  const claim = view?.lowest && view.highest ? `The ${view.rows.length} largest builder codes charged between ${bpText(view.lowest.medianBp)} and ${bpText(view.highest.medianBp)}, median day of the last ${data?.days.length} days.` : undefined;
  return (
    <Panel
      id="builder-codes-rates"
      title="What does each app charge me?"
      suffix={data ? `Last ${data.days.length} days` : "Last 30 days"}
      capture={{ filename: "builder-codes-rates", claim }}
      figures={
        view?.lowest &&
        view.highest && (
          <Figures>
            <Figure label="Lowest median" value={bpText(view.lowest.medianBp)} sub={onTenThousand(view.lowest.medianBp)} />
            <Figure label="Highest median" value={bpText(view.highest.medianBp)} sub={onTenThousand(view.highest.medianBp)} />
            <Figure label="Same rate every day" value={`${view.flat} of ${view.rows.length}`} sub="builders" />
          </Figures>
        )
      }
      legend={
        <>
          {!tables && <DotKey tone="accent">One day: builder fees over volume</DotKey>}
          {!tables && <TickKey>Median day</TickKey>}
          <Legend
            items={[
              { label: "Perps, spot and outcomes mixed" },
              { label: `At most ${data?.limitsBp.perps ?? 10} bp on perps, ${data?.limitsBp.spot ?? 100} on spot` },
              { label: "The exchange's own fee is not in it" },
              ...(tables ? [{ label: "Builder fees over the volume of the same fills" }] : []),
              ...(!tables && view && view.past > 0 ? [{ label: `${view.past} ${view.past === 1 ? "day" : "days"} past ${view.top} bp, held at the edge` }] : []),
            ]}
          />
        </>
      }
      emptyLabel="No day of the last 30 was read"
      skeleton="block"
      reserveHeight={400}
      {...state}
    >
      {view && tables && <RatesTable rows={view.rows} />}
      {data && view && !tables && (
        <DotRows
          lanes={lanes}
          domain={[0, view.top]}
          reference={data.limitsBp.perps}
          formatTick={(value) => `${value} bp`}
          labelWidth={phone ? 100 : 128}
          valueWidth={phone ? 54 : 72}
          valueHead="Median"
          laneHeight={phone ? 28 : 26}
          label={`Builder fee rate of the ${view.rows.length} largest builders, one dot a day over the last ${data.days.length} days`}
          describe={(lane, point) => `${nameOf(lane)}, ${dateText(data.days[Number(point.id)])}: ${bpText(point.value, 2)}`}
          tip={(lane, point) => {
            const row = rowOf(lane);
            if (!row) return null;
            return (
              <>
                <TipTitle>{`${builderLabel(row)}, ${dateText(data.days[Number(point.id)])}`}</TipTitle>
                <TipLine>
                  <TipFigure label="That day" value={bpText(point.value, 2)} />
                  <TipFigure label="Median" value={bpText(row.medianBp, 2)} />
                  <TipFigure label="Lowest and highest" value={`${row.low.toFixed(2)} to ${bpText(row.high, 2)}`} />
                </TipLine>
                <TipLine>
                  <TipFigure label={`Builder fees, ${row.days} days`} value={usdText(row.fees)} />
                  <TipFigure label="Volume" value={usdText(row.volume)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
