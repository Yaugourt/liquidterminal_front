"use client";

import { useRef } from "react";
import { usePathname } from "next/navigation";
import { barForPath, type TabGroup } from "@/lib/sidebar-config";
import { cn } from "@/lib/utils";
import { useDottedPhoto } from "./dot-raster/useDottedPhoto";
import type { SectionPhoto } from "./dot-raster/types";
import { SectionTabs } from "./SectionTabs";
import { useHasPanelViews } from "./PanelView";
import { PanelViewSwitch } from "./PanelViewSwitch";
import { useHasReport, useViewMode } from "./ViewMode";
import { TutorialButton } from "./tutorial/TutorialButton";
import { useAutoOpenTutorial } from "./tutorial/useSectionTutorial";
import { ViewModeSwitch } from "./ViewModeSwitch";

export interface SectionHeaderProps {
  /** The section (or page group) whose tabs the bar lists: an entry of the registry in `sidebar-config`. */
  section: TabGroup;
  /**
   * The page title, 34 px. Leave it out for the compact band: the tab bar
   * alone, which is what every page not yet rebuilt gets.
   */
  title?: string;
  /**
   * What the "?" button does instead of reopening the section's tutorial. Leave it
   * out: the button appears by itself when the section has a tutorial, and the
   * tutorial opens on the first visit.
   */
  onHelp?: () => void;
  /**
   * The photograph condensed into dots at the right of the band. Leave it out
   * for no art at all. The dotted photograph is the only dotted object of a page.
   */
  photo?: SectionPhoto;
  /** Tab to mark as the current page; default: the tab the current path lights. */
  activeHref?: string;
  /** Live count after a tab's label, by tab href. */
  counts?: Readonly<Record<string, string>>;
  className?: string;
}

/**
 * The header band of a section, under the top bar: title and "?" on the left,
 * the dotted photograph on the right, then the tab bar with the photo credit.
 * Compact (no `title`): the tab bar alone, aligned with the page content. On a
 * page that has a Report (inside a `ViewModeProvider`) the Screen / Report
 * switch sits under the title on a phone; on a desktop it is in the top bar. The
 * choice of panels (`show` on the provider) sits under the title everywhere.
 */
export function SectionHeader({ section, title, onHelp, photo, activeHref, counts, className }: SectionHeaderProps) {
  const pathname = usePathname();
  const hasReport = useHasReport();
  const report = useViewMode() === "report";
  const hasViews = useHasPanelViews() && !report;
  const bar = barForPath(pathname);
  const current = activeHref ?? (bar?.group.id === section.id ? bar.tab.href : undefined);
  const titled = title !== undefined;
  // The compact band of a legacy page has no title, hence no tutorial.
  useAutoOpenTutorial(titled ? section.id : null);

  const artRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  useDottedPhoto({ art: artRef, img: imgRef, canvas: canvasRef, title: titleRef, text: textRef }, photo?.cells);

  const titleBlock = titled && (
    <div
      ref={textRef}
      className={cn(
        "grid gap-3",
        photo
          ? "absolute left-5 top-[60px] z-[3] max-[1180px]:left-4 max-[760px]:inset-x-3 max-[760px]:top-[112px]"
          : "px-5 pb-6 pt-8 max-[1180px]:px-4 max-[760px]:px-3 max-[760px]:pt-6",
        photo && hasViews && "min-[761px]:top-[34px]"
      )}
    >
      <div data-raster-guard className="flex items-center gap-3">
        <h1
          ref={titleRef}
          data-raster-guard
          className="-ml-0.5 text-[34px] font-semibold leading-10 tracking-[-0.028em] max-[760px]:text-[30px] max-[760px]:leading-9"
        >
          {title}
        </h1>
        <TutorialButton sectionId={section.id} onClick={onHelp} />
      </div>
      {(hasReport || hasViews) && (
        <div data-raster-guard className={cn("flex items-center gap-2 justify-self-start", !hasViews && "min-[761px]:hidden")}>
          {hasReport && <ViewModeSwitch placement="band" />}
          <PanelViewSwitch />
        </div>
      )}
    </div>
  );

  return (
    <div className={cn("bg-base", className)}>
      {titled && (
        <div
          ref={artRef}
          className={cn("group relative overflow-hidden bg-base", photo && "h-[152px] max-[760px]:h-[204px]", photo && hasViews && "max-[760px]:h-[212px]")}
        >
          {photo && (
            <>
              {/* A plain img: the dots are drawn from this very element, and it stays until they are. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={photo.src}
                alt={photo.alt}
                width={1200}
                height={800}
                className="absolute right-0 top-0 h-full w-[62%] object-cover [object-position:50%_45%] group-data-[dotted]:opacity-0 max-[760px]:h-[120px] max-[760px]:w-full"
              />
              <canvas ref={canvasRef} aria-hidden className="absolute left-0 top-0 z-[1]" />
            </>
          )}
          {titleBlock}
        </div>
      )}
      <div
        className={cn(
          "relative flex min-h-11 items-center gap-6 border-b border-border-subtle",
          titled ? "border-t px-5 max-[1180px]:px-4 max-[760px]:px-0" : "px-6 max-[760px]:px-0"
        )}
      >
        <SectionTabs
          label={`${section.name} pages`}
          tabs={section.tabs}
          activeHref={current}
          counts={counts}
          className={cn("max-[760px]:flex-1 max-[760px]:pr-10", titled ? "max-[760px]:pl-3" : "max-[760px]:pl-6")}
        />
        {photo && (
          <p className="ml-auto max-w-[330px] text-right text-[12px] leading-4 text-text-tertiary max-[1180px]:sr-only">
            {photo.credit}
          </p>
        )}
        {/* Fade at the right edge of the strip: more tabs lie beyond it. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-r from-base/0 to-base min-[761px]:hidden"
        />
      </div>
    </div>
  );
}
