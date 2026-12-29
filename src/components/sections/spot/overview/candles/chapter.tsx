"use client";

import type { ReactNode } from "react";
import type { DataTableColumn } from "@/components/socle/DataTable";
import { DataTable } from "@/components/socle/DataTable";
import { SOURCES } from "@/components/socle/sources";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { PerpGap } from "@/services/spot/perp-gap";
import { readNote } from "../../../perpetuals/shared/report-parts";
import { bpFigure, gapHours, gapSummary, type GapSummary } from "./model";

interface Row extends GapSummary {
  id: string;
  token: string;
}

const COLUMNS: DataTableColumn<Row>[] = [
  { id: "asset", header: "Spot token", width: "minmax(0,1fr)", cell: (row) => row.token },
  { id: "median", header: "Middle hour", width: "minmax(84px,auto)", numeric: true, cell: (row) => bpFigure(row.median) },
  { id: "latest", header: "Last hour", width: "minmax(84px,auto)", numeric: true, cell: (row) => bpFigure(row.latest.bp) },
  { id: "low", header: "Lowest", width: "minmax(76px,auto)", numeric: true, cell: (row) => bpFigure(row.min) },
  { id: "high", header: "Highest", width: "minmax(76px,auto)", numeric: true, cell: (row) => bpFigure(row.max) },
];

export interface GapChapter {
  chapter: { id: string; subject: string; title: string; text: string; part?: string };
  figure: { label: string; caption: string; note: ReactNode; figure: ReactNode };
}

/** The chapter of spot against perp, written only when there are figures. `cite` gives its source a number. */
export function perpGapChapter(gap: PerpGap | null, cite: (key: string, text: string) => number, label: () => string): GapChapter[] {
  const block = gap?.block;
  if (!block?.data) return [];
  const rows = block.data.pairs.flatMap((pair): Row[] => {
    const summary = gapSummary(gapHours(pair));
    return summary ? [{ ...summary, id: pair.id, token: pair.token }] : [];
  });
  if (rows.length === 0) return [];
  const source = cite("perp-gap", `${SOURCES.hyperliquid.label}, hourly closes of the spot pairs, and ${SOURCES.hypedexer.label} or ${SOURCES.hyperliquid.label}, hourly closes of the perps, through Liquid Terminal${readNote(block.readAt)}.`);
  const under = rows.filter((row) => row.median < 0).length;
  const caption = "Spot close against perp close, basis points, over 7 days of hours";
  return [
    {
      chapter: {
        id: "perp-gap",
        subject: "Spot against perp",
        title: `In the middle hour of the last 7 days, spot traded under the perp for ${formatCount(under)} of ${formatCount(rows.length)} assets`,
        text: "The figure is the close of the spot pair over the close of the perp of the same asset, less 1. Under 0, spot is the cheaper of the two. Funding, fees and the price of moving between the two are not counted.",
      },
      figure: {
        label: label(),
        caption,
        note: `UTC hours that have both closes; 100 bp is 1%. Source ${source}.`,
        figure: <DataTable caption={caption} columns={COLUMNS} rows={rows} rowId={(row) => row.id} rowHeight={30} phoneColumns={["asset", "median"]} />,
      },
    },
  ];
}
