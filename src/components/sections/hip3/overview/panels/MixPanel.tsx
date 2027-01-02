"use client";

import { useMemo } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3Share } from "@/services/hip3";
import { hasOtherCategory, OTHER_CATEGORY_NOTE } from "../../../perpetuals/shared/labels";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import type { ReadState } from "../../../perpetuals/shared/read";
import { DexStackedBars } from "../../shared/DexStackedBars";
import { DexSwatch } from "../../shared/DexSwatch";
import { perpetualsDoor } from "../../shared/doors";
import { dateText, pctText } from "../../shared/labels";
import { SHARE_CHART_HEIGHT } from "./SharePanel";
import { axisShare, gapCounts, gapNotes, mixRows, mixView, ROLLING_NOTE, SHARE_GAP_TEXT } from "../shareModel";

const pick = (answer: Hip3Share) => answer.mix;
const EXPECTED = ["liquidterminal", "hyperliquid"] as const;
const isEmpty = (data: NonNullable<Hip3Share["mix"]["data"]>) => data.totalUsd.every((value) => value === null);
/** The categories that get a figure: three hold on one line beside the share panel, and the bars and the Report give the rest. */
const HEAD = 3;

/**
 * What trades today compared with last month? The volume of all perps by category, one stacked bar per UTC day, in
 * share: the total moves too much from day to day for dollars to compare two compositions, so dollars are in the tip.
 * The categories are today's, applied to every day, and the legend says so.
 */
export function MixPanel({ read }: { read: ReadState<Hip3Share> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.mix.data ?? null;
  const view = useMemo(() => (data ? mixView(data) : null), [data]);
  const rows = view ? mixRows(view) : [];
  const last = view && view.last !== null ? view.days[view.last] : null;
  const before = view && view.before !== null ? view.days[view.before] : null;

  const crypto = rows.find((row) => row.key === "crypto");
  const claim = last && crypto ? `On ${dateText(last)}, ${pctText(1 - crypto.share)} of Hyperliquid perp volume was outside crypto.` : undefined;
  const notes = data ? gapNotes(gapCounts(data.gap)) : [];

  return (
    <Panel
      id="hip3-mix"
      title="Perp volume by category"
      suffix={data ? `share of the 24h volume, ${data.days.length} ${data.days.length === 1 ? "day" : "days"}` : undefined}
      capture={{ filename: "perp-volume-by-category", claim }}
      figures={
        rows.length > 0 ? (
          <Figures>
            {rows.slice(0, HEAD).map((row) => (
              <Figure
                key={row.key}
                size="sm"
                label={row.label}
                value={pctText(row.share)}
                sub={before && row.shareBefore !== null ? `was ${pctText(row.shareBefore)} on ${formatUtcDay(before)}` : "no earlier day yet"}
              />
            ))}
          </Figures>
        ) : undefined
      }
      legend={
        view && data ? (
          <>
            {[...view.categories].reverse().map((category) => (
              <span key={category.key} className="flex items-center gap-1.5 whitespace-nowrap">
                <DexSwatch className={category.swatch} />
                {category.label}
              </span>
            ))}
            <Legend
              items={[
                ...(last ? [{ label: `Figures: ${dateText(last)}`, captureHide: true }] : []),
                { label: ROLLING_NOTE },
                { label: "Past days are sorted with today's category list" },
                ...(hasOtherCategory(view.categories) ? [{ label: OTHER_CATEGORY_NOTE, captureHide: true }] : []),
                ...notes.map((label) => ({ label })),
              ]}
            />
          </>
        ) : undefined
      }
      door={perpetualsDoor("Markets")}
      skeleton="block"
      emptyLabel="No day can be compared yet"
      reserveHeight={SHARE_CHART_HEIGHT}
      {...state}
    >
      {data && view && (
        <ChartFill height={SHARE_CHART_HEIGHT}>
          {(height) => (
            <DexStackedBars
              days={view.days}
              stacks={view.categories.map((category) => ({ key: category.key, fill: category.fill, values: category.share }))}
              domainMax={1}
              height={height}
              formatTick={axisShare}
              label="Share of each category in the volume of all Hyperliquid perps, one bar per UTC day"
              tip={(index) => {
                const gap = data.gap[index];
                return (
                  <>
                    <TipTitle>{dateText(view.days[index])}, last hour UTC</TipTitle>
                    {gap !== null ? (
                      <TipLine>{SHARE_GAP_TEXT[gap]}</TipLine>
                    ) : (
                      <>
                        <TipLine>
                          {[...view.categories].reverse().map((category) => (
                            <TipFigure key={category.key} label={category.label} value={`${pctText(category.share[index])}, ${formatUsdFigure(category.volumeUsd[index])}`} />
                          ))}
                        </TipLine>
                        <TipLine>
                          <TipFigure label="All perps, rolling 24h" value={formatUsdFigure(view.totalUsd[index])} />
                        </TipLine>
                      </>
                    )}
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
