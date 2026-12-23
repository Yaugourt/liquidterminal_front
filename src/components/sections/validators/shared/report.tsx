"use client";

import type { ReactNode } from "react";
import { PageSection } from "@/components/common";
import { ReportChapter, ReportSheet } from "@/components/socle/ReportSheet";
import type { ValidatorsBlock, ValidatorsPageState } from "@/services/validators";
import { createSourceList, ReportFigure, ReportWaiting } from "../../perpetuals/shared/report-parts";
import { readSpanText, stampText } from "./format";
import { FoldTable, type FoldColumn } from "./FoldTable";
import { headFigures, type HeadFigure } from "./HeadFigures";

/** One finding of a Report, with the table or the drawing that backs it. */
export interface ValidatorsChapter {
  id: string;
  subject: string;
  title: string;
  text: ReactNode;
  figure: ReactNode;
  /** The table is as wide as the sheet: it goes under the text, never beside it. */
  wide?: boolean;
}

/** A chapter whose table takes the width of the sheet: the title and the text side by side above it, so nothing stands beside a long table. Local: the kit's `ReportChapter` has one layout. */
function WideChapter({ id, n, chapter }: { id: string; n: number; chapter: ValidatorsChapter }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-10 scroll-mt-24 border-t-2 border-text-primary pt-5">
      <div className="flex items-start gap-x-10 max-[1180px]:gap-x-7 max-[900px]:flex-col max-[900px]:gap-y-4">
        <span className="-ml-[3px] w-[59px] shrink-0 text-[56px] font-semibold leading-[48px] tracking-[-0.04em] text-brand max-[1180px]:w-[51px] max-[900px]:text-[40px] max-[900px]:leading-10">{n}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] leading-5 text-text-tertiary">{chapter.subject}</p>
          <h3 id={`${id}-title`} className="mt-1 text-balance text-[22px] font-semibold leading-7 tracking-[-0.02em]">{chapter.title}</h3>
        </div>
        <p className="min-w-0 flex-1 pt-6 text-pretty text-[15px] leading-6 text-text-secondary max-[900px]:pt-0">{chapter.text}</p>
      </div>
      <div className="mt-6 pl-24 max-[1180px]:pl-0">{chapter.figure}</div>
    </section>
  );
}

/** The numbered sources: each block is cited once, with when its oldest and newest inputs were read. */
export const DAYS = "Liquid Terminal";
export function validatorsSources() {
  const list = createSourceList();
  return {
    cite: (key: string, what: string, block: ValidatorsBlock<unknown>, from = "Hyperliquid") => `Source ${list.cite(key, `${from}, ${what}: ${readSpanText(block.readAt, block.readTo)}.`)}.`,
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

interface ValidatorsReportProps {
  page: ValidatorsPageState;
  tab: string;
  chapters: readonly ValidatorsChapter[];
  sources: ReturnType<typeof validatorsSources>;
  deck: string;
  method: readonly string[];
  /** Beside the title. A figure whose block is missing is not in the list. */
  figures: readonly HeadFigure[];
  onRetry: () => void;
}

/**
 * The Report of a page of the Validators section. The header of the sheet gives the OLDEST reading; when the newest differs the line under the
 * title gives both. A chapter whose block is missing is not written.
 */
export function ValidatorsReport({ page, tab, chapters, sources, deck, method, figures, onRetry }: ValidatorsReportProps) {
  if (chapters.length === 0 || page.oldestReadAt === null) return <ReportWaiting failed={false} onRetry={onRetry} loadingText="No figure to report" />;
  const oldest = stampText(page.oldestReadAt);
  const newest = page.newestReadAt === null ? oldest : stampText(page.newestReadAt);
  const readings = oldest === newest ? "" : ` Oldest reading ${oldest}, newest ${newest}.`;
  return (
    <PageSection className="space-y-0">
      <ReportSheet kicker={`Validators · ${tab}`} title={chapters[0].title} deck={`${deck}${readings}`} readAt={new Date(page.oldestReadAt)} findings={chapters.map((c) => ({ id: `report-${c.id}`, text: c.title }))} figure={headFigures(figures)} sources={sources.list()}>
        {chapters.map((c, i) => c.wide ? <WideChapter key={c.id} id={`report-${c.id}`} n={i + 1} chapter={c} /> : (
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

/** The list of a public explorer: read as it is, checked against the register where it can be. */
export const EVERY_ADDRESS = "The list a public explorer keeps";
export const NAMES_TEXT = "A name is the text the validator registered: it is shown as written and is not a recommendation.";
