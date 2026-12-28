import { formatCount } from "@/lib/formatters/numberFormatting";
import { listButton } from "./ListInstead";

/** The line under a long list: how much of it is shown, what the filters hide, and the way to more rows, or to all. */
export function ListFoot({ shown, total, noun, hidden, more, onMore, onAll }: { shown: number; total: number; noun: readonly [one: string, many: string]; hidden?: string; more: number; onMore: () => void; onAll?: () => void }) {
  return (
    <p data-list-count data-capture-hide className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px] leading-4 text-text-secondary">
      <span aria-live="polite">{`Showing ${formatCount(shown)} of ${formatCount(total)} ${noun[total === 1 ? 0 : 1]}`}</span>
      {hidden && <span>{hidden}</span>}
      {more > 0 && (
        <button type="button" className={listButton} onClick={onMore}>
          {`Show ${formatCount(more)} more`}
        </button>
      )}
      {onAll && total - shown > more && (
        <button type="button" className={listButton} onClick={onAll}>
          {`Show all ${formatCount(total)}`}
        </button>
      )}
    </p>
  );
}
