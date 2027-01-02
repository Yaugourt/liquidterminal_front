"use client";

import type { ComponentType, ReactNode, Ref } from "react";
import { usePathname } from "next/navigation";
import { SidebarToggle, TokenAvatar, UserAccountCompact } from "@/components/common";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import { locationForPath } from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";
import { useReportAvailable, useTopBarReadTime } from "./page-chrome";
import { ViewModeSwitch } from "./ViewModeSwitch";
// Direct path (not the barrel): the barrel also re-exports the lazy-loaded widget.
import { MissionsGate } from "@/components/missions/MissionsGate";

/** What the bar says about the page: the icon and name of its section, page group or tool. */
export interface TopBarLocation {
  name: string;
  IconComponent?: ComponentType<{ className?: string }>;
  /** HL CDN token logo instead of an icon component. */
  tokenIcon?: string;
}

interface TopBarViewProps {
  location?: TopBarLocation;
  /** Newest read time of the page, in ms. Absent: no "updated" is shown, never a made-up one. */
  readAt?: number | null;
  /** Shows the Screen / Report switch (the page has a Report). */
  showViewSwitch: boolean;
  /** Phone only: the burger that opens the menu drawer. */
  onOpenMenu?: () => void;
  menuOpen?: boolean;
  burgerRef?: Ref<HTMLButtonElement>;
  /** Right end of the bar: Donate, settings and the account controls. */
  children?: ReactNode;
}

/**
 * The bar across the top of every page, 52 px, in view while the page
 * scrolls: the burger (phone), where you are, when the page's data was read,
 * the Screen / Report switch (pages with a Report), the missions pill, then the account controls.
 * Presentational: `TopBar` feeds it from the page.
 */
export function TopBarView({ location, readAt, showViewSwitch, onOpenMenu, menuOpen, burgerRef, children }: TopBarViewProps) {
  const Icon = location?.IconComponent;
  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-[52px] items-center gap-4 border-b border-border-subtle bg-base pl-5 pr-4 print:hidden",
        "max-[760px]:gap-2 max-[760px]:pl-4 max-[760px]:pr-3"
      )}
    >
      {onOpenMenu && (
        <SidebarToggle
          ref={burgerRef}
          onClick={onOpenMenu}
          aria-expanded={menuOpen}
          aria-controls="menu"
          className="-ml-2 h-10 w-10 shrink-0 text-text-primary hover:bg-surface-2 hover:text-text-primary min-[761px]:hidden"
        />
      )}
      {location && (
        <span className="flex min-w-0 items-center gap-2 text-[15px] font-semibold">
          {location.tokenIcon ? (
            <TokenAvatar assetName={location.tokenIcon} size="xs" className="shrink-0 rounded-full" />
          ) : Icon ? (
            <Icon className="h-[18px] w-[18px] shrink-0 text-brand" />
          ) : null}
          <span className="truncate">{location.name}</span>
        </span>
      )}
      {readAt != null && (
        <span className="flex items-center gap-2 whitespace-nowrap text-[13px] text-text-secondary max-[840px]:hidden">
          <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-brand" />
          <span className="max-[960px]:hidden">updated</span>
          <time dateTime={new Date(readAt).toISOString()} className="mono text-text-primary">
            {formatReadTime(readAt, "clock")}
          </time>
        </span>
      )}
      <span className="flex-1" />
      {showViewSwitch && <ViewModeSwitch placement="top-bar" />}
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </header>
  );
}

/** The top bar of the shell: reads the page's place, read time and Report from the address and the page. */
export function TopBar(props: Pick<TopBarViewProps, "onOpenMenu" | "menuOpen" | "burgerRef">) {
  const pathname = usePathname();
  const readAt = useTopBarReadTime();
  const hasReport = useReportAvailable();
  return (
    <TopBarView location={locationForPath(pathname)} readAt={readAt} showViewSwitch={hasReport} {...props}>
      <MissionsGate />
      <UserAccountCompact />
    </TopBarView>
  );
}
