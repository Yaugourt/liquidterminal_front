/**
 * The line that stands in for the rows of a list, with the way out of it, and the button under a list.
 * To move into the kit: the HIP-4 tabs write the same two.
 */

export const listButton = "focus-ring inline-flex h-7 items-center rounded-control border border-border-strong px-2.5 text-[12px] font-medium text-text-primary hover:bg-surface-2 max-[760px]:h-11 max-[760px]:px-3";

export function ListInstead({ text, action }: { text: string; action: { label: string; onClick: () => void } }) {
  return (
    <div role="status" data-list-instead className="flex min-h-[152px] flex-col items-center justify-center gap-3 border-t border-border-subtle px-4 text-center text-[13px] text-text-secondary">
      <span>{text}</span>
      <button type="button" className={listButton} onClick={action.onClick}>
        {action.label}
      </button>
    </div>
  );
}
