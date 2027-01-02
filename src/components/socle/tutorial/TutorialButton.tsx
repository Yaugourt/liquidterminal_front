"use client";

import { TUTORIAL_HELP_ATTR } from "./help";
import { useSectionTutorial } from "./useSectionTutorial";

interface TutorialButtonProps {
  /** The section (or `demo`) whose tutorial the button opens. */
  sectionId: string;
  /** Opens something else than the tutorial; the button then shows even when the section has none. */
  onClick?: () => void;
}

/**
 * The "?" next to a section title: reopens its tutorial from the first screen.
 * A section with no tutorial gets no button (no dead control), and the dialog
 * hands the focus back to this button when it closes.
 */
export function TutorialButton({ sectionId, onClick }: TutorialButtonProps) {
  const { available, show } = useSectionTutorial(sectionId);
  if (!available && !onClick) return null;
  return (
    <button
      type="button"
      data-raster-guard
      {...{ [TUTORIAL_HELP_ATTR]: sectionId }}
      onClick={onClick ?? show}
      aria-label="Show the tutorial again"
      title="Show the tutorial again"
      aria-haspopup="dialog"
      className="focus-ring inline-flex h-7 w-7 shrink-0 translate-y-0.5 items-center justify-center rounded-control border border-border-strong bg-base text-[13px] font-medium leading-none text-text-secondary hover:text-text-primary"
    >
      ?
    </button>
  );
}
