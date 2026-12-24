"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGlobalSearch } from "@/store/use-global-search";

type SearchTriggerVariant = "menu" | "hero";

interface SearchTriggerProps {
  /** "menu": the side menu's field. "hero": large landing field. */
  variant?: SearchTriggerVariant;
  className?: string;
}

const STYLES: Record<SearchTriggerVariant, { button: string; icon: string; label: string; kbd: string }> = {
  // A bordered row; on the 64 px rail only the icon stays. The shortcut hint is
  // hidden on a phone, which has no keyboard.
  menu: {
    button:
      "focus-ring h-9 gap-2 rounded-panel border border-border-subtle pl-2.5 pr-2 text-text-secondary hover:border-border-strong hover:text-text-primary rail:justify-center rail:border-transparent rail:bg-surface rail:px-0",
    icon: "h-4 w-4",
    label: "text-[13px] rail:hidden",
    kbd: "rounded-control bg-surface-3 px-1 font-sans text-[12px] font-medium text-text-secondary rail:hidden max-[760px]:hidden",
  },
  hero: {
    button: "h-12 gap-3 rounded-lg border border-border-default bg-surface px-4 hover:border-brand/60",
    icon: "h-4 w-4 text-text-tertiary",
    label: "text-[13px] text-text-tertiary",
    kbd: "mono rounded-md border border-border-subtle bg-surface-2 px-1.5 py-0.5 text-[11px] text-text-tertiary",
  },
};

const PLACEHOLDERS: Record<SearchTriggerVariant, string> = {
  menu: "Search Hyperliquid",
  hero: "Search tokens, wallets, validators, vaults…",
};

/**
 * Input-looking button that opens the global search palette. Every search
 * entry point on the site goes through this so behaviour stays identical.
 * The Ctrl K / Cmd K shortcut itself is bound once in `GlobalSearch`.
 */
export function SearchTrigger({ variant = "menu", className }: SearchTriggerProps) {
  const setOpen = useGlobalSearch((s) => s.setOpen);
  const [isMac, setIsMac] = useState(true);

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.userAgent));
  }, []);

  const styles = STYLES[variant];

  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Search Hyperliquid"
      className={cn("group flex w-full items-center text-left transition-colors", styles.button, className)}
    >
      <Search className={cn("shrink-0", styles.icon)} />
      <span className={cn("flex-1 truncate", styles.label)}>{PLACEHOLDERS[variant]}</span>
      <kbd className={cn("shrink-0", styles.kbd)}>{isMac ? "⌘K" : "Ctrl K"}</kbd>
    </button>
  );
}
