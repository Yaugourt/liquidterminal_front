"use client";

import { usePathname } from "next/navigation";
import { useSidebarBadges } from "@/hooks/useSidebarBadges";
import { barForPath } from "@/lib/sidebar-config";
import { SectionHeader } from "./SectionHeader";

/**
 * The tab bar every page not yet rebuilt gets, mounted once in the shell under
 * the top bar: the compact `SectionHeader`, with the live counts the menu used
 * to carry. It stays in view while the page scrolls (the validated mockup lets
 * it scroll away; the legacy pages keep their tabs in reach until their
 * section is rebuilt). Nothing is rendered when the page belongs to no tab bar,
 * when its section has a single page (the top bar already names it), or when
 * the section is rebuilt: its page renders its own band.
 */
export function SectionBand() {
  const hit = barForPath(usePathname());
  // Same hooks as the menu: useDataFetching's cache shares the requests.
  const badges = useSidebarBadges();
  if (!hit || hit.group.tabs.length < 2) return null;
  // Only the 14 sections carry a status; the page groups (Home, Explorer, Learn) never become v2.
  if ("status" in hit.group && hit.group.status === "v2") return null;

  // Counts only: the HYPE row's price badge is not a page count.
  const counts: Record<string, string> = {};
  for (const tab of hit.group.tabs) {
    const badge = badges[tab.href];
    if (badge && badge.tone === "muted") counts[tab.href] = badge.text;
  }

  return (
    <div className="sticky top-[52px] z-20 bg-base print:hidden">
      <div className="mx-auto w-full max-w-[1600px]">
        <SectionHeader section={hit.group} activeHref={hit.tab.href} counts={counts} />
      </div>
    </div>
  );
}
