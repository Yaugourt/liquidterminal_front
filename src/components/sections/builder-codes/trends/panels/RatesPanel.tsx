"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { BuilderCodesRates, BuilderCodesTrends } from "@/services/builder-codes";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { dateText } from "../../../hip3/shared/labels";
import { DotKey, DotRows, TickKey, type DotLane } from "@/components/socle/charts/DotRows";
import { builderLabel } from "../../shared/BuilderCell";
import { usdText } from "../../shared/labels";
import { bpText, onTenThousand, ratesView } from "../rates";
import { FILES_SOURCES, type TrendsRead } from "../read";

const pick = (answer: BuilderCodesTrends) => answer.rates;
const isEmpty = (data: BuilderCodesRates) => data.builders.length === 0;
/** The longest name a lane has room for; the tip gives it whole. */
const NAME_MAX = 14;

/**
 * What each app takes on top of the exchange's fee: one dot a day per builder, its builder fees over the volume of the same
 * fills. A builder that never moves is one point; one that spreads charges several rates, or trades spot some days. Always the
 * last 30 days: the question is what it charges now, whatever the range of the page.
 */
export function RatesPanel({ read }: { read: TrendsRead }) {
  const phone = useIsPhone();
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
          <DotKey tone="accent">One day: builder fees over volume</DotKey>
          <TickKey>Median day</TickKey>
          <Legend
            items={[
              { label: "Perps, spot and outcomes mixed" },
              { label: `At most ${data?.limitsBp.perps ?? 10} bp on perps, ${data?.limitsBp.spot ?? 100} on spot` },
              { label: "The exchange's own fee is not in it" },
              ...(view && view.past > 0 ? [{ label: `${view.past} ${view.past === 1 ? "day" : "days"} past ${view.top} bp, held at the edge` }] : []),
            ]}
          />
        </>
      }
      emptyLabel="No day of the last 30 was read"
      skeleton="block"
      reserveHeight={400}
      {...state}
    >
      {data && view && (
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
