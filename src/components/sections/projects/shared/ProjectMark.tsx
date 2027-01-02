"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** The first letter or digit of a name, so `$BOZO` reads B. */
export const initialOf = (title: string) => (title.replace(/^[^\p{L}\p{N}]+/u, "").charAt(0) || title.charAt(0) || "?").toLocaleUpperCase("en");

/**
 * The mark of a row: its logo when the row holds a full address that loads, else its initial on a quiet tile. A logo
 * stored as a bare key (no host) is not guessed into an address.
 */
export function ProjectMark({ title, logo, size = 24 }: { title: string; logo: string | null; size?: 24 | 32 | 48 }) {
  const [failed, setFailed] = useState(false);
  const usable = logo !== null && /^https:\/\//i.test(logo) && !failed;
  const box = size === 48 ? "h-12 w-12 text-[18px]" : size === 32 ? "h-8 w-8 text-[14px]" : "h-6 w-6 text-[12px]";
  if (usable) {
    // A remote logo of any host: next/image would need each host declared.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt="" width={size} height={size} onError={() => setFailed(true)} className={cn("shrink-0 rounded-control bg-surface-3 object-cover", box)} />;
  }
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-control bg-surface-3 font-semibold text-text-secondary", box)}>
      {initialOf(title)}
    </span>
  );
}
