"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useSectionTutorials } from "@/store/use-section-tutorials";
import { cn } from "@/lib/utils";
import { TUTORIAL_HELP_ATTR } from "./help";
import { tutorialFor } from "./tutorials";
import type { SectionTutorialContent, TutorialArtSize, TutorialStep } from "./types";

const action =
  "focus-ring inline-flex h-9 items-center justify-center rounded-control px-4 text-[13px] font-medium transition-colors max-[760px]:h-11 max-[760px]:px-3.5";

/** The drawing of a screen, laid out for the size the box actually has (a phone gets its own layout). */
function TutorialArt({ step }: { step: TutorialStep }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<TutorialArtSize | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box} className="relative h-[264px] shrink-0 overflow-hidden border-b border-border-subtle bg-base max-[760px]:h-[200px]">
      {size && (
        <svg viewBox={`0 0 ${size.width} ${size.height}`} width={size.width} height={size.height} role="img" aria-label={step.artLabel} className="block">
          {step.art(size)}
        </svg>
      )}
    </div>
  );
}

interface TutorialDialogProps {
  id: string;
  content: SectionTutorialContent;
  onClose: () => void;
}

/**
 * The dialog of a tutorial: a drawing, a sentence, a few lines, the dots of
 * the screens and Back / Next (Done on the last). Radix gives the focus trap
 * and Escape; the arrow keys change screen. Opening focuses Next; closing
 * hands the focus back to the "?" button of the section.
 */
function TutorialDialog({ id, content, onClose }: TutorialDialogProps) {
  const [index, setIndex] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  const last = content.steps.length - 1;
  const step = content.steps[index];

  const go = (to: number) => setIndex(Math.min(Math.max(to, 0), last));
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight") go(index + 1);
    else if (event.key === "ArrowLeft") go(index - 1);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        hideClose
        data-tutorial={id}
        overlayClassName="socle-dialog-veil bg-base/75 backdrop-blur-[3px]"
        className="socle-dialog flex max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] max-w-[720px] flex-col gap-0 overflow-y-auto rounded-panel border-border-subtle bg-base p-0 text-text-primary backdrop-blur-none"
        onKeyDown={onKeyDown}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          next.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          // The "?" of the section, not wherever the focus happened to be before the dialog.
          const help = document.querySelector<HTMLElement>(`[${TUTORIAL_HELP_ATTR}="${id}"]`);
          if (help) {
            event.preventDefault();
            help.focus();
          }
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the tutorial"
          title="Close"
          className="focus-ring absolute right-3 top-3 z-[5] inline-flex h-9 w-9 items-center justify-center rounded-control bg-base/60 text-text-secondary hover:bg-surface-2 hover:text-text-primary max-[760px]:h-11 max-[760px]:w-11"
        >
          <X className="h-4 w-4" />
        </button>

        <TutorialArt step={step} />

        <div className="grid min-h-[192px] shrink-0 content-start gap-2 px-8 pb-1 pt-6 max-[760px]:min-h-0 max-[760px]:px-5 max-[760px]:pt-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] leading-5 text-text-tertiary">
              {content.kicker}, {index + 1} of {content.steps.length}
            </p>
            {index < last && (
              <button type="button" onClick={onClose} className="focus-ring -my-2 inline-flex h-9 items-center rounded-control px-2 text-[13px] text-text-tertiary hover:text-text-primary max-[760px]:h-11">
                Skip
              </button>
            )}
          </div>
          <DialogTitle className="text-balance text-[26px] font-semibold leading-8 tracking-[-0.022em] max-[760px]:text-[22px] max-[760px]:leading-7">{step.title}</DialogTitle>
          <DialogDescription className="max-w-[60ch] text-pretty text-[15px] leading-6 text-text-secondary [&_b]:font-medium [&_b]:text-text-primary">{step.body}</DialogDescription>
        </div>

        <div className="flex shrink-0 items-center gap-3 px-8 pb-6 pt-5 max-[760px]:px-5 max-[760px]:pb-5 max-[760px]:pt-4">
          <div role="group" aria-label="Progress" className="mr-auto flex gap-1">
            {content.steps.map((_, k) => (
              <button
                key={k}
                type="button"
                onClick={() => go(k)}
                aria-label={`Screen ${k + 1}`}
                aria-current={k === index ? "step" : undefined}
                className="focus-ring grid h-6 w-6 place-items-center rounded-full max-[760px]:h-11"
              >
                <span className={cn("h-2 w-2 rounded-full", k === index ? "bg-brand" : "bg-border-strong")} />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            className={cn(action, "border border-border-strong text-text-secondary hover:text-text-primary", index === 0 && "invisible")}
          >
            Back
          </button>
          <button
            ref={next}
            type="button"
            onClick={() => (index === last ? onClose() : go(index + 1))}
            className={cn(action, "bg-primary-btn font-semibold text-primary-btn-fg hover:bg-primary-btn-hover")}
          >
            {index === last ? "Done" : "Next"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The tutorial dialog of the whole app, mounted once in the shell: it shows
 * the tutorial the store says is open (the "?" of a header, or the first-visit
 * check) and counts it as seen the moment it is on screen, so Escape, Skip and
 * Done all mean "seen". A screen starts at the first drawing every time.
 */
export function SectionTutorial() {
  const openId = useSectionTutorials((s) => s.openId);
  const close = useSectionTutorials((s) => s.close);
  const markSeen = useSectionTutorials((s) => s.markSeen);
  const content = openId ? tutorialFor(openId) : null;
  const version = content?.version;

  useEffect(() => {
    if (openId && version !== undefined) markSeen(openId, version);
  }, [openId, version, markSeen]);

  if (!openId || !content) return null;
  return <TutorialDialog key={openId} id={openId} content={content} onClose={close} />;
}
