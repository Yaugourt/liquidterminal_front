import { formatCount } from "@/lib/formatters/numberFormatting";

/**
 * The parts of a list the service pages: the placeholder while a page is read, the line that stands in for the rows, the
 * pager under them. `scope` names the list in the page's `data-` attributes (`data-settled-pager`).
 * To move into the kit: a `DataTable` whose pages come from the server.
 */

export const pagerButton = "focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent max-[760px]:h-11 max-[760px]:px-3";

/** Rows of placeholder while a page is read, as tall as the rows they replace, so the page does not jump. */
export function ListWaiting({ scope, rows, rowHeight, label }: { scope: string; rows: number; rowHeight: number; label: string }) {
  return (
    <div {...{ [`data-${scope}-pending`]: true }} role="status" aria-label={label} style={{ minHeight: 28 + rows * rowHeight }}>
      {Array.from({ length: Math.min(rows, 25) }, (_, index) => (
        <div key={index} aria-hidden className="flex items-center border-t border-border-subtle" style={{ height: rowHeight }}>
          <span className="h-3 w-full animate-pulse rounded-[2px] bg-surface-2" />
        </div>
      ))}
    </div>
  );
}

/** What a line in place of the rows says, with the way out of it. */
export function ListInstead({ scope, text, action }: { scope: string; text: string; action: { label: string; onClick: () => void } }) {
  return (
    <div role="status" {...{ [`data-${scope}-instead`]: true }} className="flex min-h-[152px] flex-col items-center justify-center gap-3 border-t border-border-subtle text-center text-[13px] text-text-secondary">
      <span>{text}</span>
      <button type="button" className={pagerButton} onClick={action.onClick}>
        {action.label}
      </button>
    </div>
  );
}

/** A button of the pager. Off, it says so (`aria-disabled`) but keeps the focus, which a disabled button would drop. */
function Turn({ label, off, onClick }: { label: string; off: boolean; onClick: () => void }) {
  return (
    <button type="button" className={pagerButton} aria-disabled={off} onClick={off ? undefined : onClick}>
      {label}
    </button>
  );
}

interface ListPagerProps {
  scope: string;
  /** The page on screen; null while another one is read. */
  data: { page: number; size: number; total: number; rows: readonly unknown[] } | null;
  /** The page asked for, said while it is read. */
  asked: number;
  readingText: string;
  onTurn: (page: number) => void;
}

/** Which rows are on screen and the two ways to the others. It stays while a page is read, so the button that asked for it keeps the focus. */
export function ListPager({ scope, data, asked, readingText, onTurn }: ListPagerProps) {
  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;
  const first = data && data.total > 0 ? (data.page - 1) * data.size + 1 : 0;
  return (
    <nav {...{ [`data-${scope}-pager`]: true }} data-capture-hide aria-label="Pages of the list" className="mt-3 flex flex-wrap items-center gap-3 text-[12px] leading-4 text-text-secondary">
      <span aria-live="polite">{data ? `Rows ${formatCount(first)} to ${formatCount(first + data.rows.length - 1)} of ${formatCount(data.total)}` : readingText}</span>
      <span className="ml-auto flex items-center gap-2">
        <Turn label="Previous" off={!data || data.page <= 1} onClick={() => data && onTurn(data.page - 1)} />
        <span className="whitespace-nowrap">{data ? `Page ${formatCount(data.page)} of ${formatCount(pages)}` : `Page ${formatCount(asked)}`}</span>
        <Turn label="Next" off={!data || data.page >= pages} onClick={() => data && onTurn(data.page + 1)} />
      </span>
    </nav>
  );
}
