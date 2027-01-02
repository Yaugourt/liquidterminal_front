import { JsonLd } from "@/components/JsonLd";
import { cn } from "@/lib/utils";

export interface FaqEntry {
  q: string;
  a: string;
}

/**
 * The FAQ of a rebuilt page: one folded block at the foot of the page, native
 * `<details>` so every answer is in the first HTML (crawlers that never run
 * scripts read it) and works with no script at all. Answers are plain strings:
 * the visible text and the FAQPage markup cannot drift apart. It is not a data
 * panel: no source line, no read time.
 */
export function Faq({ items, className }: { items: readonly FaqEntry[]; className?: string }) {
  if (items.length === 0) return null;
  return (
    <details className={cn("group/faq rounded-panel bg-surface [--pin:20px] open:pb-1 max-[760px]:[--pin:16px]", className)}>
      <summary className="focus-ring flex cursor-pointer list-none items-baseline gap-2 rounded-panel px-[var(--pin)] py-3.5 text-[15px] font-semibold leading-5 [&::-webkit-details-marker]:hidden">
        <span>FAQ</span>
        <small className="text-[13px] font-normal text-text-secondary">{items.length} questions</small>
        <span aria-hidden className="mono ml-auto text-[16px] font-normal leading-5 text-text-secondary group-open/faq:hidden">+</span>
        <span aria-hidden className="mono ml-auto hidden text-[16px] font-normal leading-5 text-text-secondary group-open/faq:inline">-</span>
      </summary>
      {items.map((item) => (
        <details key={item.q} className="group/q mx-[var(--pin)] border-t border-border-subtle">
          <summary className="focus-ring flex cursor-pointer list-none gap-2 rounded-[2px] py-3 text-[14px] leading-5 [&::-webkit-details-marker]:hidden">
            <span>{item.q}</span>
            <span aria-hidden className="mono ml-auto text-[16px] leading-5 text-text-secondary group-open/q:hidden">+</span>
            <span aria-hidden className="mono ml-auto hidden text-[16px] leading-5 text-text-secondary group-open/q:inline">-</span>
          </summary>
          <p className="max-w-[72ch] pb-3.5 text-[14px] leading-[22px] text-text-secondary">{item.a}</p>
        </details>
      ))}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
        }}
      />
    </details>
  );
}
