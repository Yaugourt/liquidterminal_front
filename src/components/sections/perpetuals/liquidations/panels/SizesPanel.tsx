"use client";

import { useMemo } from "react";
import { FlowBars } from "@/components/socle/charts/FlowBars";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill, ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import { BarCell } from "@/components/socle/RankBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatCount, formatShare, formatUsdAxis, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { LiquidationClasses, PerpsLiquidations } from "@/services/perps";
import { LARGE_FROM_USD, sizeMirror, type SizeMirror } from "../charts-model";
import { sizes, smallShare, windowTitle, type SizeFacts } from "../model";
import { useLiquidationsPanel } from "../useLiquidationsPanel";
import type { LiquidationsRead } from "../useLiquidationsRead";

const pick = (answer: PerpsLiquidations) => answer.classes;
const isEmpty = (data: LiquidationClasses) => sizes(data).events === 0;

const HEIGHT = 220;
const WORDS = { name: "Size", left: "Events", right: "Dollars", end: "Share" };
const TONES = { left: "bg-series-1", right: "bg-series-4" };

/** The two shares of a row in the width of one figure: "38% / 2%". */
const both = (events: number | null, usd: number | null) => `${formatShare(events, 1)} / ${formatShare(usd, 1)}`;

/** "Under $10" in the middle of a sentence; the K and the M of the bounds keep their case. */
const inSentence = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

function Swatch({ tone, label }: { tone: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <i aria-hidden className={`inline-block h-2.5 w-2.5 rounded-[2px] ${tone}`} />
      {label}
    </span>
  );
}

/** For each size, its part of the events against its part of the dollars, mirrored on one scale. */
function SharesMirror({ facts, height }: { facts: SizeMirror; height: number }) {
  const rows = facts.rows.map((row) => ({ id: row.label, sold: row.eventShare ?? 0, bought: row.usdShare ?? 0 }));
  const rowOf = (id: string) => facts.rows.find((row) => row.label === id);
  return (
    <FlowBars
      caption="Share of the events and of the dollars by size of liquidation"
      rows={rows}
      words={WORDS}
      tones={TONES}
      height={height}
      name={(row) => (
        <span tabIndex={0} className="focus-ring rounded-sm">
          {row.id}
        </span>
      )}
      end={(row) => both(rowOf(row.id)?.eventShare ?? null, rowOf(row.id)?.usdShare ?? null)}
      tip={(row) => {
        const size = rowOf(row.id);
        if (!size) return null;
        return (
          <>
            <TipTitle>{size.label}</TipTitle>
            <TipLine>
              <TipFigure label="Events" value={`${formatCount(size.events)} · ${smallShare(size.eventShare)}`} />
              <TipFigure label="Amount" value={`${formatUsdFigure(size.usd)} · ${smallShare(size.usdShare)}`} />
            </TipLine>
          </>
        );
      }}
    />
  );
}

/**
 * Events and dollars by the size of the event, over the whole window: whether the amount comes from many small ones or
 * a few large ones, as a mirror of the two shares over the table. The bounds of the classes come from the answer.
 */
export function SizesPanel({ read }: { read: LiquidationsRead }) {
  const view = usePanelView();
  const mirrored = view === "both";
  const state = useLiquidationsPanel(read, pick, { isEmpty });
  const block = read.data?.classes.data ?? null;
  const facts = useMemo(() => (block ? sizes(block) : null), [block]);
  const mirror = useMemo(() => (block ? sizeMirror(block) : null), [block]);
  const max = facts ? Math.max(1, ...facts.rows.map((row) => row.usd)) : 1;
  const columns = useMemo<DataTableColumn<SizeFacts>[]>(
    () => [
      { id: "size", header: "Size", width: mirrored ? "minmax(88px,1fr)" : "minmax(0,auto)", cell: (row) => row.label },
      // Under the mirror the bars would draw the dollars a second time.
      ...(mirrored ? [] : [{ id: "bar", header: "", width: "minmax(24px,1fr)", cell: (row) => <BarCell segments={[{ value: row.usd, tone: "native" }]} max={max} /> } satisfies DataTableColumn<SizeFacts>]),
      { id: "events", header: "Events", width: "auto", numeric: true, cell: (row) => formatCount(row.events) },
      { id: "eventShare", header: "% events", width: "auto", numeric: true, cell: (row) => smallShare(row.eventShare) },
      { id: "usd", header: "Amount", width: "auto", numeric: true, cell: (row) => formatUsdFigure(row.usd) },
      { id: "usdShare", header: "% amount", width: "auto", numeric: true, cell: (row) => smallShare(row.usdShare) },
    ],
    [max, mirrored]
  );

  return (
    <Panel
      id="perps-liquidations-sizes"
      title="By size"
      suffix={windowTitle(read.period, read.scope)}
      emptyLabel="Nothing was liquidated in this window"
      capture={{
        filename: "liquidations-by-size",
        claim: view === "charts" && mirror?.large
          ? `Liquidations of ${formatUsdAxis(LARGE_FROM_USD)} or more were ${smallShare(mirror.large.eventShare)} of the events and ${smallShare(mirror.large.usdShare)} of the dollars.`
          : facts?.mostEvents && facts.mostUsd ? `Most liquidations were ${inSentence(facts.mostEvents.label)}; most of the amount came from ${inSentence(facts.mostUsd.label)}.` : undefined,
      }}
      figures={
        facts && (
          <Figures>
            <Figure label="Most events" value={facts.mostEvents?.label ?? ""} sub={facts.mostEvents ? `${smallShare(facts.mostEvents.eventShare)} of events` : undefined} word />
            <Figure label="Most dollars" value={facts.mostUsd?.label ?? ""} sub={facts.mostUsd ? `${smallShare(facts.mostUsd.usdShare)} of the amount` : undefined} size="sm" word />
            <Figure label="Largest" value={formatUsdFigure(facts.largestUsd)} sub="single event" size="sm" />
          </Figures>
        )
      }
      legend={
        <>
          {view !== "tables" && (
            <span data-capture-hide={mirrored || undefined} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Swatch tone={TONES.left} label="Share of events" />
              <Swatch tone={TONES.right} label="Share of dollars" />
              <span>One scale for both sides</span>
            </span>
          )}
          <Legend items={[...(view === "tables" ? [{ label: "Amount bars" }] : []), { label: "Every event of the window" }]} />
        </>
      }
      skeletonSize={8}
      reserveHeight={view === "both" ? 520 : 300}
      {...state}
    >
      {facts && mirror && (
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <ChartPart>
            {/* The image of All keeps the table: the two do not fit in one. */}
            <div data-capture-hide={mirrored || undefined} className="flex min-w-0 flex-1 flex-col">
              <ChartFill height={HEIGHT}>{(height) => <SharesMirror facts={mirror} height={height} />}</ChartFill>
            </div>
          </ChartPart>
          <TablePart>
            <DataTable phoneColumns={["size", "events", "usd"]}
              caption="Liquidations by size of the event"
              columns={columns}
              rows={facts.rows}
              rowId={(row) => String(row.fromUsd)}
              rowHeight={32}
              rowTip={(row) => (
                <>
                  <TipTitle>{row.label}</TipTitle>
                  <TipLine>
                    <TipFigure label="Largest" value={formatUsdFigure(row.largestUsd)} />
                  </TipLine>
                </>
              )}
            />
          </TablePart>
        </div>
      )}
    </Panel>
  );
}
