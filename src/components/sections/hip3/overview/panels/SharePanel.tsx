"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { Hip3Share } from "@/services/hip3";
import { MultiLineChart, type ChartSeries } from "../../../portfolio-margin/overview/panels/MultiLineChart";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import type { ReadState } from "../../../perpetuals/shared/read";
import { DexSwatch } from "../../shared/DexSwatch";
import { perpetualsDoor } from "../../shared/doors";
import { dateText, pctText } from "../../shared/labels";
import { axisShare, gapCounts, gapNotes, ROLLING_NOTE, SHARE_GAP_TEXT, shareChange, shareView, type SharePoint } from "../shareModel";

const pick = (answer: Hip3Share) => answer.share;
const EXPECTED = ["liquidterminal"] as const;
/** Under this many days with a value, the figures say it better than two lines. */
const MIN_POINTS = 5;
/** Low enough for the Capture to keep the legend, without which the two lines have no name. */
export const SHARE_CHART_HEIGHT = 172;
const isEmpty = (data: NonNullable<Hip3Share["share"]["data"]>) => data.volume.totalUsd.every((value) => value === null) && data.openInterest.totalUsd.every((value) => value === null);

function ShareFigure({ label, last, before }: { label: string; last: SharePoint | null; before: SharePoint | null }) {
  return (
    <Figure
      label={label}
      value={last ? pctText(last.share) : <NoData reason="No day can be compared yet" />}
      sub={last ? `${dateText(last.day)}${before ? `, was ${pctText(before.share)} on ${formatUtcDay(before.day)}` : ""}` : undefined}
    />
  );
}

/**
 * Is HIP-3 taking a share of perpetual trading? Two lines, one point per UTC day: HIP-3 over all perps, in volume and in
 * open interest, on one scale from zero. A day that cannot be compared has no point, and the legend counts it.
 */
export function SharePanel({ read }: { read: ReadState<Hip3Share> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.share.data ?? null;
  const view = useMemo(() => (data ? shareView(data) : null), [data]);
  const volume = view ? shareChange(view.days, view.volume) : null;
  const oi = view ? shareChange(view.days, view.oi) : null;
  const drawn = view !== null && Math.max(view.volume.filter((value) => value !== null).length, view.oi.filter((value) => value !== null).length) >= MIN_POINTS;

  const series: ChartSeries[] = view
    ? [
        { id: "volume", label: "Volume", stroke: "stroke-series-1", values: view.volume },
        { id: "oi", label: "Open interest", stroke: "stroke-text-primary", values: view.oi, dashed: true },
      ]
    : [];
  // A mark every week (every day or two on a young record), counted back from the last day.
  const every = view && view.days.length > 14 ? 7 : view && view.days.length > 7 ? 2 : 1;
  const marks = view ? view.days.flatMap((day, index) => ((view.days.length - 1 - index) % every === 0 ? [{ index, label: formatUtcDay(day) }] : [])) : [];

  const claim =
    volume?.last && oi?.last && volume.last.day === oi.last.day
      ? `On ${dateText(volume.last.day)}, HIP-3 had ${pctText(volume.last.share)} of Hyperliquid perp volume and ${pctText(oi.last.share)} of open interest.`
      : undefined;
  const notes = data ? gapNotes(gapCounts(data.volume.gap, data.openInterest.gap)) : [];

  return (
    <Panel
      id="hip3-share"
      title="HIP-3 share of all perps"
      suffix="by day, UTC"
      capture={{ filename: "hip3-share-of-perps", claim }}
      figures={
        view ? (
          <Figures>
            <ShareFigure label="Share of volume" last={volume?.last ?? null} before={volume?.before ?? null} />
            <ShareFigure label="Share of open interest" last={oi?.last ?? null} before={oi?.before ?? null} />
          </Figures>
        ) : undefined
      }
      legend={
        data ? (
          <>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <DexSwatch className="bg-series-1" />
              Volume
            </span>
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <i aria-hidden className="inline-block w-3.5 shrink-0 border-t-2 border-dashed border-text-primary" />
              Open interest
            </span>
            <Legend
              items={[
                { label: ROLLING_NOTE },
                ...(data.days.length > 0 ? [{ label: `From ${dateText(data.days[0])}` }] : []),
                ...notes.map((label) => ({ label })),
                ...(drawn ? [] : [{ label: `The lines are drawn from ${MIN_POINTS} recorded days` }]),
              ]}
            />
          </>
        ) : undefined
      }
      door={perpetualsDoor("Open interest")}
      skeleton="block"
      emptyLabel="No day can be compared yet"
      reserveHeight={drawn || !data ? SHARE_CHART_HEIGHT : 48}
      {...state}
    >
      {data && view && drawn && (
        <ChartFill height={SHARE_CHART_HEIGHT}>
          {(height) => (
            <MultiLineChart
              series={series}
              marks={marks}
              height={height}
              formatValue={axisShare}
              label="Share of HIP-3 in the volume and the open interest of all Hyperliquid perps, one point per UTC day"
              describe={(index) => `${dateText(view.days[index])}: volume ${view.volume[index] === null ? "no data" : pctText(view.volume[index])}, open interest ${view.oi[index] === null ? "no data" : pctText(view.oi[index])}`}
              tip={(index) => {
                const volumeGap = data.volume.gap[index];
                const oiGap = data.openInterest.gap[index];
                return (
                  <>
                    <TipTitle>{dateText(view.days[index])}, last hour UTC</TipTitle>
                    <TipLine>
                      <TipFigure label="Volume, rolling 24h" value={view.volume[index] === null ? "no data" : pctText(view.volume[index])} />
                      <TipFigure label="Open interest" value={view.oi[index] === null ? "no data" : pctText(view.oi[index])} />
                    </TipLine>
                    {(volumeGap ?? oiGap) && <TipLine>{SHARE_GAP_TEXT[(volumeGap ?? oiGap) as keyof typeof SHARE_GAP_TEXT]}</TipLine>}
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
