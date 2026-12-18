import type { CatalogueRow } from "@/services/projects";
import { cn } from "@/lib/utils";

/** The links a row lists, in one order, the first present one first: website, X, Discord, Telegram. */
export function linkList(row: Pick<CatalogueRow, "website" | "links">): Array<{ label: string; href: string; note?: string; title?: string }> {
  const list: Array<{ label: string; href: string; note?: string; title?: string }> = [];
  if (row.website) {
    list.push({
      label: row.website.host,
      href: row.website.url,
      note: row.website.secure === false ? "not secure (http)" : undefined,
      title: row.website.secure === false ? "The address listed is served over http, without encryption" : undefined,
    });
  }
  if (row.links.x) list.push({ label: "X", href: row.links.x });
  if (row.links.discord) list.push({ label: "Discord", href: row.links.discord });
  if (row.links.telegram) list.push({ label: "Telegram", href: row.links.telegram });
  return list;
}

/** The links of a row on one or two lines, aligned at the top; none is written "no link listed". */
export function ProjectLinks({ row, className }: { row: Pick<CatalogueRow, "website" | "links">; className?: string }) {
  const list = linkList(row);
  if (list.length === 0) return <span className="text-[12px] text-text-tertiary">– no link listed</span>;
  return (
    <span className={cn("flex min-w-0 flex-wrap content-start items-baseline gap-x-3 gap-y-0.5 text-[13px] leading-[18px]", className)}>
      {list.map((link) => (
        <span key={link.href} className="inline-flex min-w-0 items-baseline gap-1.5">
          <a href={link.href} target="_blank" rel="noopener noreferrer nofollow" className="focus-ring truncate rounded-[2px] text-text-primary underline decoration-border-strong underline-offset-2 hover:decoration-text-secondary">
            {link.label}
          </a>
          {link.note && (
            <span title={link.title} className="whitespace-nowrap text-[12px] text-text-tertiary">
              {link.note}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
