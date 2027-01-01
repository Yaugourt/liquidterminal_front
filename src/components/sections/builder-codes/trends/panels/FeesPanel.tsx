"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { usePanelView } from "@/components/socle/PanelView";
import { BarCell } from "@/components/socle/RankBar";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { BuilderCodesDailyFees, BuilderCodesTrends, BuilderCodesTrendsRange } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { dateText, pctText } from "../../../hip3/shared/labels";
import { BuilderCell, builderLabel } from "../../shared/BuilderCell";
import { fullCountText, usdText } from "../../shared/labels";
import { BuilderDayBars } from "../charts/BuilderDayBars";
import { builderTone, followedText, OTHERS_TONE, overRange, RANGES, rangeWords, stackOf, sumOf } from "../model";
import { FILES_SOURCES, type TrendsRead } from "../read";
import { largestRows, type LargestRow } from "../tables";

const pick = (answer: BuilderCodesTrends) => answer.fees;
const isEmpty = (data: BuilderCodesDailyFees) => data.days.length === 0;
/** Builders named one by one in a day's tip; the others of the day are summed on one line. */
const TIP_BUILDERS = 5;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** A colour swatch of the legend: the tone of a stack part, with its opacity. */
export function Swatch({ className, opacity }: { className: string; opacity: number }) {
  return <i aria-hidden style={{ opacity }} className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] ${className}`} />;
}

/** The largest builders of the range as rows: what each earned, its part of all, its best day. */
function LargestTable({ data }: { data: BuilderCodesDailyFees }) {
  const phone = useIsPhone();
  const [boxRef, width] = useMeasuredWidth<HTMLDivElement>();
  const rows = useMemo(() => largestRows(data), [data]);
  const max = Math.max(1, ...rows.filter((row) => row.builder).map((row) => row.total));
  const name = (row: LargestRow) => (row.builder ? <BuilderCell row={row.builder} /> : <span className="text-text-secondary">{`${fullCountText(row.count)} others`}</span>);
  const best = (row: LargestRow) => (row.best ? usdText(row.best.fees) : <NoData reason="No fee on the days read" />);
  if (phone) {
    return (
      <PhoneCards
        rows={rows}
        rowId={(row) => row.id}
        title="Largest builders"
        description="The largest builders of the range by builder fees."
        card={(row) => <PhoneCard head={name(row)} values={[<CardValue key="f" label="Builder fees" value={usdText(row.total)} />, <CardValue key="s" label="Share" value={pctText(row.share)} />, <CardValue key="b" label="Best day" value={best(row)} />]} />}
      />
    );
  }
  const columns: FitColumn<LargestRow>[] = [
    { id: "n", header: "#", width: track(28), need: 28, fold: 0, numeric: true, cell: (row) => (row.builder ? String(rows.indexOf(row) + 1) : "") },
    { id: "builder", header: "Builder", width: track(260), need: 260, fold: 0, cell: name },
    { id: "bar", header: "", width: track(80, true), need: 80, fold: 9, captureHide: true, cell: (row) => (row.builder ? <BarCell segments={[{ value: row.total, tone: "hip3" }]} max={max} /> : <span aria-hidden />) },
    { id: "fees", header: "Builder fees", width: track(96), need: 96, fold: 0, numeric: true, cell: (row) => usdText(row.total) },
    { id: "share", header: "Share", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => pctText(row.share) },
    { id: "best", header: "Best day", width: track(80), need: 80, fold: 2, numeric: true, cell: best },
    { id: "day", header: "On", width: track(100), need: 100, fold: 3, numeric: true, cell: (row) => (row.best ? dateText(row.best.day) : "") },
    { id: "days", header: "Days with a fee", width: track(108), need: 108, fold: 4, numeric: true, cell: (row) => String(row.daysPaid) },
  ];
  return (
    <div ref={boxRef} className="min-w-0">
      <DataTable caption="The largest builders of the range by builder fees" columns={fitColumns(columns, width)} rows={rows} rowId={(row) => row.id} rowHeight={32} captureRows={13} />
    </div>
  );
}

/**
 * Builder fees by day: the 12 largest builders of the range, each its own part of the bar, largest at the bottom, and
 * the other builders summed in grey. A day not read is a hatched slot. Fees only: the volume of the files and of the
 * data source are not counted the same way, so no volume is drawn. In Tables, the same builders as rows.
 */
export function FeesPanel({ read, range, onRange }: { read: TrendsRead; range: BuilderCodesTrendsRange; onRange: (range: BuilderCodesTrendsRange) => void }) {
  const tables = usePanelView() === "tables";
  const state = useBlockPanel(read, pick, { expected: FILES_SOURCES, isEmpty });
  const data = read.data?.fees.data ?? null;

  const view = useMemo(() => {
    if (!data) return null;
    const parts = data.builders.map((entry, index) => ({ entry, tone: builderTone(index) }));
    const stacks = [...parts.map(({ entry, tone }) => stackOf(entry.address, tone, entry.fees)), stackOf("others", OTHERS_TONE, data.others.fees)];
    const { total, days } = sumOf(data.total);
    const values = data.total;
    let peak = -1;
    values.forEach((value, index) => {
      if (value !== null && (peak < 0 || value > (values[peak] as number))) peak = index;
    });
    return { parts, stacks, total, days, peak };
  }, [data]);

  const words = rangeWords(range);
  const claim = view && view.days > 0 ? `${capital(followedText(read.data))} earned ${usdText(view.total)} in fees over ${view.days} days read, of ${overRange(range)}.` : undefined;

  return (
    <Panel
      id="builder-codes-fees-by-day"
      title="Builder fees by day"
      suffix={words}
      control={<PanelSegment label="Range" options={RANGES.map(({ value, label }) => ({ value, label }))} value={range} onChange={onRange} />}
      controlWraps
      capture={{ filename: "builder-codes-fees-by-day", claim }}
      figures={
        view &&
        data && (
          <Figures>
            <Figure label="Builder fees" value={view.days === 0 ? <NoData reason="No day of this range was read" /> : usdText(view.total)} sub={`${followedText(read.data)}, on the days read`} />
            <Figure label="Per day read" size="sm" value={view.days === 0 ? <NoData reason="No day of this range was read" /> : usdText(view.total / view.days)} />
            <Figure
              label="Largest day"
              size="sm"
              value={view.peak < 0 ? <NoData reason="No day of this range was read" /> : usdText(data.total[view.peak] as number)}
              sub={view.peak < 0 ? undefined : dateText(data.days[view.peak])}
            />
          </Figures>
        )
      }
      legend={
        tables ? (
          <Legend items={[{ label: `The ${data?.builders.length ?? 12} largest of the range among the builders followed` }, { label: "Share: of the fees of all of them, on the days read" }]} />
        ) : view && data ? (
          <>
            <span className="flex items-center gap-1.5 whitespace-nowrap text-text-tertiary">Largest at the bottom</span>
            <span className="text-text-tertiary">Of the builders followed, not of every builder</span>
            {view.parts.map(({ entry, tone }) => (
              <span key={entry.address} className="flex items-center gap-1.5 whitespace-nowrap">
                <Swatch className={tone.swatch} opacity={tone.opacity} />
                <span className={entry.name.text ? undefined : "mono"}>{builderLabel(entry)}</span>
                {entry.name.withheld && <span className="text-text-tertiary">name withheld</span>}
              </span>
            ))}
            {data.others.count > 0 && (
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Swatch className={OTHERS_TONE.swatch} opacity={OTHERS_TONE.opacity} />
                {`Others, ${fullCountText(data.others.count)}`}
              </span>
            )}
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] border border-border-strong [background:repeating-linear-gradient(45deg,transparent_0_2px,rgb(var(--border-strong,128_128_128)/0.7)_2px_3px)]" />
              Day not read
            </span>
          </>
        ) : undefined
      }
      emptyLabel="No day was read in this range"
      skeleton="block"
      reserveHeight={300}
      {...state}
    >
      {data && tables && <LargestTable data={data} />}
      {data && view && !tables && (
        <BuilderDayBars
          days={data.days}
          stacks={view.stacks}
          label={`Builder fees by day over ${words}, by builder`}
          formatAxis={formatUsdAxis}
          formatTop={usdText}
          tip={(index) => {
            const value = data.total[index];
            if (value === null) {
              return (
                <>
                  <TipTitle>{dateText(data.days[index])}, UTC day</TipTitle>
                  <TipLine>Not read</TipLine>
                </>
              );
            }
            const byDay = view.parts.map(({ entry }) => ({ entry, fees: entry.fees[index] ?? 0 })).filter((item) => item.fees > 0).sort((a, b) => b.fees - a.fees);
            const named = byDay.slice(0, TIP_BUILDERS);
            const rest = value - named.reduce((sum, item) => sum + item.fees, 0);
            return (
              <>
                <TipTitle>{dateText(data.days[index])}, UTC day</TipTitle>
                <TipLine>
                  {named.map((item) => (
                    <TipFigure key={item.entry.address} label={builderLabel(item.entry)} value={usdText(item.fees)} />
                  ))}
                  {rest > 0.5 && <TipFigure label="Others" value={usdText(rest)} />}
                </TipLine>
                <TipLine>
                  <TipFigure label="Total" value={usdText(value)} />
                </TipLine>
              </>
            );
          }}
        />
      )}
    </Panel>
  );
}
