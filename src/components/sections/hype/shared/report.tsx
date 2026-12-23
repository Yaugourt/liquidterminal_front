"use client";

import type { ReactNode } from "react";
import { PageSection } from "@/components/common";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import { SOURCES } from "@/components/socle/sources";
import type { HypeBlock, HypePage, HypeSource } from "@/services/hype";
import { createSourceList, ReportFigure, ReportWaiting } from "../../perpetuals/shared/report-parts";
import { readSpanText, stampText } from "./format";
import { FoldTable, type FoldColumn } from "./FoldTable";
import { headFigures, type HeadFigure } from "./HeadFigures";

/** One finding of a Report, with the table or the drawing that backs it. */
export interface HypeChapter {
  id: string;
  subject: string;
  title: string;
  text: ReactNode;
  figure: ReactNode;
}

const nameOf = (id: HypeSource) => (id === "explorer" ? "a public block explorer" : SOURCES[id].label);

/** The numbered sources: each block is cited once, with who gives its figures and when its oldest and newest inputs were read. */
export function hypeSources() {
  const list = createSourceList();
  return {
    cite: (key: string, what: string, block: HypeBlock<unknown>) => `Source ${list.cite(key, `${what}: ${block.source.map(nameOf).join(", ")}, ${readSpanText(block.readAt, block.readTo)}.`)}.`,
    list: list.list,
  };
}

/** A table beside the text of a chapter: numbered, folded like the Screen's on a phone. */
export function ChapterTable<T>({ n, caption, note, columns, rows, rowId, twoLines = false }: { n: number; caption: string; note: ReactNode; columns: readonly FoldColumn<T>[]; rows: readonly T[]; rowId: (row: T) => string; /** A row name has a second line. */ twoLines?: boolean }) {
  return (
    <ReportFigure label={`Table ${n}`} caption={caption} note={note}>
      <FoldTable caption={caption} columns={columns} rows={rows} rowId={rowId} rowHeight={twoLines ? 38 : 30} />
    </ReportFigure>
  );
}

export interface PairRow {
  label: string;
  value: ReactNode;
}
/** The two-column table of a list of measures. */
export const PAIR_COLUMNS: readonly FoldColumn<PairRow>[] = [
  { id: "measure", header: "Measure", width: "minmax(0,1fr)", cell: (row) => row.label },
  { id: "value", header: "Value", width: "auto", numeric: true, phone: true, cell: (row) => row.value },
];

interface HypeReportProps {
  page: HypePage;
  tab: string;
  chapters: readonly HypeChapter[];
  sources: ReturnType<typeof hypeSources>;
  deck: string;
  method: readonly string[];
  /** Beside the title. A figure whose block is missing is not in the list. */
  figures: readonly HeadFigure[];
  onRetry: () => void;
}

/**
 * The Report of a HYPE page. The header of the sheet gives the OLDEST reading; when the newest differs the line under the
 * title gives both. A chapter whose block is missing is not written.
 */
export function HypeReport({ page, tab, chapters, sources, deck, method, figures, onRetry }: HypeReportProps) {
  if (chapters.length === 0 || page.oldestReadAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No figure to report" />;
  const oldest = stampText(page.oldestReadAt);
  const newest = page.newestReadAt === null ? oldest : stampText(page.newestReadAt);
  const readings = oldest === newest ? "" : ` Oldest reading ${oldest}, newest ${newest}.`;
  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker={`HYPE · ${tab}`} title={chapters[0].title} deck={`${deck}${readings}`} readAt={new Date(page.oldestReadAt)} findings={chapters.map((c) => ({ id: `report-${c.id}`, text: c.title }))} figure={headFigures(figures)} sources={sources.list()}>
        {chapters.map((c, i) => (
          <ReportChapter key={c.id} id={`report-${c.id}`} n={i + 1} subject={c.subject} title={c.title} figure={c.figure}>
            <p>{c.text}</p>
          </ReportChapter>
        ))}
        <section aria-label="Method" className="mt-10 border-t-2 border-text-primary pt-5">
          <h3 className="mb-1 text-[15px] font-semibold leading-6">Method</h3>
          <div className="max-w-[72ch] space-y-3 text-[14px] leading-[22px] text-text-secondary">
            {method.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </section>
      </ReportSheet>
    </PageSection>
  );
}
