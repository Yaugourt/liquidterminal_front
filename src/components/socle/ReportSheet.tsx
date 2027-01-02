import type { ReactNode } from "react";
import { formatReadTime } from "@/lib/formatters/dateFormatting";

/** One line of the contents list: the finding, linking to the chapter that backs it. */
export interface ReportFinding {
  /** `id` of the `ReportChapter` it points to. */
  id: string;
  text: string;
}

/** One numbered source in the notes at the end of the sheet. */
export interface ReportSource {
  n: number;
  label: string;
  href?: string;
}

export interface ReportSheetProps {
  /** Where the sheet comes from, e.g. "Perpetuals · Overview". */
  kicker: string;
  /** The strongest finding of the reading, as a headline. */
  title: string;
  /** One sentence under the title. */
  deck?: string;
  /** When the figures were read (the sheet prints it in UTC). */
  readAt: Date;
  /** Said in place of "Read <readAt>" when the figures were not all read at one moment (a table kept by hand). */
  readLine?: string;
  /** Contents: one line per finding, each linking to its chapter. */
  findings?: readonly ReportFinding[];
  /** Figure beside the title, in the right-hand column. */
  figure?: ReactNode;
  /** The chapters (`ReportChapter`). */
  children: ReactNode;
  sources?: readonly ReportSource[];
}

/**
 * The Report: the same page written on paper. A sheet of paper set into the
 * dark shell (`data-register="paper"` swaps every token to its paper value),
 * with the title block, the contents, the chapters and the numbered sources.
 * It prints as the sheet alone (see the print rules in `globals.css`).
 */
export function ReportSheet({ kicker, title, deck, readAt, readLine: given, findings, figure, children, sources }: ReportSheetProps) {
  const readLine = given ?? `Read ${formatReadTime(readAt, "stamp")}`;
  return (
    <article
      data-register="paper"
      data-report-sheet
      aria-label={title}
      className="rounded-panel bg-base px-12 pb-10 pt-2 text-[15px] leading-6 text-text-primary max-[1180px]:px-8 max-[1180px]:pb-8 max-[760px]:-mx-2 max-[760px]:rounded-none max-[760px]:px-4 max-[760px]:pb-7 max-[760px]:pt-1 print:rounded-none print:p-0"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,440px)] items-start gap-12 pt-8 max-[900px]:grid-cols-1 max-[900px]:gap-8">
        <div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 text-text-secondary">
            <span className="font-medium text-brand">{kicker}</span>
            <span>Report</span>
            <span>{readLine}</span>
          </p>
          <h2 className="mt-3 text-balance text-[40px] font-semibold leading-[48px] tracking-[-0.033em] max-[760px]:text-[30px] max-[760px]:leading-9">
            {title}
          </h2>
          {deck && <p className="mt-2 text-pretty text-[16px] leading-6 text-text-secondary">{deck}</p>}
          {findings && findings.length > 0 && (
            <ol className="mt-6 border-t-2 border-text-primary">
              {findings.map((finding, index) => (
                <li key={finding.id + index}>
                  <a
                    href={`#${finding.id}`}
                    className="focus-ring group grid grid-cols-[28px_minmax(0,1fr)] items-baseline gap-2 border-b border-border-subtle py-2"
                  >
                    <span className="text-[13px] font-semibold text-brand">{index + 1}</span>
                    <span className="text-pretty text-[16px] font-medium leading-6 group-hover:text-brand">{finding.text}</span>
                  </a>
                </li>
              ))}
            </ol>
          )}
        </div>
        {figure && <div>{figure}</div>}
      </div>

      {children}

      {sources && sources.length > 0 && (
        <section
          aria-label="Sources"
          className="mt-10 grid grid-cols-[56px_minmax(0,1fr)] gap-x-10 border-t-2 border-text-primary pt-5 max-[900px]:grid-cols-1 print:break-inside-avoid"
        >
          <h3 className="col-start-2 mb-1 text-[15px] font-semibold leading-6 max-[900px]:col-start-1">Sources</h3>
          <ol className="col-start-2 grid gap-1 text-[13px] leading-5 text-text-secondary max-[900px]:col-start-1">
            {sources.map((source) => (
              <li key={source.n} className="flex gap-3">
                <span className="w-4 shrink-0 font-semibold text-brand">{source.n}</span>
                {source.href ? (
                  <a href={source.href} className="focus-ring underline underline-offset-2 hover:text-text-primary">
                    {source.label}
                  </a>
                ) : (
                  <span>{source.label}</span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <p className="mt-8 flex flex-wrap justify-between gap-4 border-t border-border-subtle pt-3 text-[13px] text-text-tertiary">
        <span>Liquid Terminal, {kicker}</span>
        <span>{readLine}</span>
      </p>
    </article>
  );
}

interface ReportChapterProps {
  /** Anchor the contents list links to. */
  id: string;
  /** Chapter number, shown large in brand colour. */
  n: number;
  title: string;
  /** Small label above the title (the subject of the chapter). */
  subject?: string;
  /** The prose of the chapter. */
  children: ReactNode;
  /** The figure or table that backs the prose, in the right-hand column. */
  figure?: ReactNode;
}

/** A numbered chapter of the Report: number, title and prose on the left, its figure on the right. */
export function ReportChapter({ id, n, title, subject, children, figure }: ReportChapterProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      // The three columns are the layout of a chapter (number, text, figure), not a table.
      // eslint-disable-next-line no-restricted-syntax
      className="mt-10 grid scroll-mt-24 grid-cols-[56px_minmax(0,340px)_minmax(0,1fr)] items-start gap-x-10 border-t-2 border-text-primary pt-5 max-[1180px]:grid-cols-[48px_minmax(0,280px)_minmax(0,1fr)] max-[1180px]:gap-x-7 max-[900px]:grid-cols-1 print:break-inside-avoid"
    >
      <span className="-ml-[3px] text-[56px] font-semibold leading-[48px] tracking-[-0.04em] text-brand max-[900px]:text-[40px] max-[900px]:leading-10">
        {n}
      </span>
      <div>
        {subject && <p className="text-[13px] leading-5 text-text-tertiary">{subject}</p>}
        <h3 id={`${id}-title`} className="mt-1 text-balance text-[22px] font-semibold leading-7 tracking-[-0.02em]">
          {title}
        </h3>
        <div className="mt-3 text-pretty text-[15px] leading-6 text-text-secondary">{children}</div>
      </div>
      {figure && <div className="max-[900px]:mt-4">{figure}</div>}
    </section>
  );
}
