"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { trackConnectStarted } from "@/lib/analytics";

interface OpenTerminalProps {
  /** Where the button is, for the funnel event the landing already sent. */
  from: "landing-nav" | "landing-hero" | "landing-close";
  quiet?: boolean;
}

/** The way into the app. */
export function OpenTerminal({ from, quiet = false }: OpenTerminalProps) {
  return (
    <Link
      href="/dashboard"
      prefetch={false}
      onClick={() => trackConnectStarted(from)}
      className={cn(
        "focus-ring inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-panel font-semibold transition-colors",
        quiet
          ? "h-9 border border-border-strong px-3.5 text-[14px] text-text-primary hover:bg-surface-2"
          : "h-12 bg-primary-btn px-[22px] text-[15px] text-primary-btn-fg hover:bg-primary-btn-hover",
      )}
    >
      Open the terminal
      {!quiet && <ArrowRight aria-hidden className="h-4 w-4" />}
    </Link>
  );
}
