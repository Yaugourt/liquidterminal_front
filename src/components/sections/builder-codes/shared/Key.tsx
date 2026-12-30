import type { ReactNode } from "react";

/** An entry of a legend with any colour of the section: the kit's `Legend` knows the tones of its bars only. */
export function Key({ swatch, opacity = 1, children }: { swatch: string; opacity?: number; children: ReactNode }) {
  return (
    <span className="flex max-w-full items-center gap-1.5">
      <i aria-hidden style={{ opacity }} className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] ${swatch}`} />
      {children}
    </span>
  );
}

/** The entry of a slot without a reading, hatched as the charts draw it. */
export function HatchKey({ children }: { children: ReactNode }) {
  return (
    <span className="flex max-w-full items-center gap-1.5">
      <i aria-hidden style={{ backgroundImage: "repeating-linear-gradient(45deg, currentColor 0 1px, transparent 1px 4px)" }} className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] text-text-secondary" />
      {children}
    </span>
  );
}
