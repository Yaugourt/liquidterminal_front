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
import { categoryLabel, hasOtherCategory, OTHER_CATEGORY_NOTE } from "../../../perpetuals/shared/labels";
import type { ReadState } from "../../../perpetuals/shared/read";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { DexStackedBars } from "../../shared/DexStackedBars";
import { DexSwatch } from "../../shared/DexSwatch";
import { perpetualsDoor } from "../../shared/doors";
import { dateText, pctText } from "../../shared/labels";
import { oiMix } from "../charts-model";
import { axisShare, categoryPaint, gapCounts, gapNotes, SHARE_GAP_TEXT } from "../shareModel";
import { SHARE_CHART_HEIGHT } from "./SharePanel";

const pick = (answer: Hip3Share) => answer.mix;
const EXPECTED = ["liquidterminal", "hyperliquid"] as const;
const isEmpty = (data: NonNullable<Hip3Share["mix"]["data"]>) => data.openInterest?.totalUsd.every((value) => value === null) ?? true;
/** The categories that get a figure, as on the volume panel. */
const HEAD = 3;

/**
 * Where does perp open interest sit, and is it moving away from crypto? The open interest of all perps at the end of each
 * UTC day by category, in share, with the colours of the volume by category above it. The categories are today's, applied
 * to every day. A back that does not send the open interest gets no panel: the rows leave it out.
 */
export function OiMixPanel({ read }: { read: ReadState<Hip3Share> }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.mix.data ?? null;
  const view = useMemo(() => (data ? oiMix(data) : null), [data]);
  const last = view && view.last !== null ? view.days[view.last] : null;
  const before = view && view.before !== null ? view.days[view.before] : null;
  const rows =
    view && view.last !== null
      ? view.categories
          .map((category) => ({ key: category.key, share: category.share[view.last as number] ?? 0, shareBefore: view.before === null ? null : category.share[view.before] }))
          .sort((a, b) => Number(a.key === "other") - Number(b.key === "other") || b.share - a.share)
      : [];
  const crypto = rows.find((row) => row.key === "crypto");
  const claim = last && crypto ? `On ${dateText(last)}, ${pctText(1 - crypto.share)} of Hyperliquid perp open interest was outside crypto.` : undefined;
  const notes = view ? gapNotes(gapCounts(view.gap)) : [];

  return (
    <Panel
      id="hip3-oi-mix"
      title="Perp open interest by category"
      suffix={view ? `share at the end of each day, ${view.days.length} ${view.days.length === 1 ? "day" : "days"}` : undefined}
      capture={{ filename: "perp-open-interest-by-category", claim }}
      figures={
        rows.length > 0 ? (
          <Figures>
            {rows.slice(0, HEAD).map((row) => (
              <Figure key={row.key} size="sm" label={categoryLabel(row.key)} value={pctText(row.share)} sub={before && row.shareBefore !== null ? `was ${pctText(row.shareBefore)} on ${formatUtcDay(before)}` : "no earlier day yet"} />
            ))}
          </Figures>
        ) : undefined
      }
      legend={
        view ? (
          <>
            {[...view.categories].reverse().map((category) => (
              <span key={category.key} className="flex items-center gap-1.5 whitespace-nowrap">
                <DexSwatch className={categoryPaint(category.key).swatch} />
                {categoryLabel(category.key)}
              </span>
            ))}
            <Legend
              items={[
                ...(last ? [{ label: `Figures: ${dateText(last)}`, captureHide: true }] : []),
                { label: "Open interest in dollars, read in the last hour of each UTC day" },
                { label: "Past days are sorted with today's category list" },
                ...(hasOtherCategory(view.categories) ? [{ label: OTHER_CATEGORY_NOTE, captureHide: true }] : []),
                ...notes.map((label) => ({ label })),
              ]}
            />
          </>
        ) : undefined
      }
      door={perpetualsDoor("Open interest")}
      skeleton="block"
      emptyLabel="No day can be compared yet"
      reserveHeight={SHARE_CHART_HEIGHT}
      {...state}
    >
      {view && (
        <div className="flex min-h-0 flex-1 flex-col">
          <ChartFill height={SHARE_CHART_HEIGHT}>
            {(height) => (
              <DexStackedBars
                days={view.days}
                stacks={view.categories.map((category) => ({ key: category.key, fill: categoryPaint(category.key).fill, values: category.share }))}
                domainMax={1}
                height={height}
                formatTick={axisShare}
                label="Share of each category in the open interest of all Hyperliquid perps, one bar per UTC day"
                tip={(index) => {
                  const gap = view.gap[index];
                  return (
                    <>
                      <TipTitle>{dateText(view.days[index])}, last hour UTC</TipTitle>
                      {gap !== null ? (
                        <TipLine>{SHARE_GAP_TEXT[gap]}</TipLine>
                      ) : (
                        <>
                          <TipLine>
                            {[...view.categories].reverse().map((category) => (
                              <TipFigure key={category.key} label={categoryLabel(category.key)} value={`${pctText(category.share[index])}, ${formatUsdFigure(category.oiUsd[index])}`} />
                            ))}
                          </TipLine>
                          <TipLine>
                            <TipFigure label="All perps, open interest" value={formatUsdFigure(view.totalUsd[index])} />
                          </TipLine>
                        </>
                      )}
                    </>
                  );
                }}
              />
            )}
          </ChartFill>
        </div>
      )}
    </Panel>
  );
}
