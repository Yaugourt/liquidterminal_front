"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useModalStatus } from "@/services/auth/privy";
import { cn } from "@/lib/utils";

/** Shared looks of a socle dialog's fields and buttons (the alert window and the track window). */
export const dialogStyle = {
  field: "grid gap-1.5",
  fieldLabel: "text-[12px] leading-4 text-text-secondary",
  control:
    "focus-ring h-10 w-full rounded-control border border-border-strong bg-base px-3 text-[14px] text-text-primary max-[760px]:h-11",
  lockedRow: "flex h-10 items-center gap-2 rounded-control bg-surface-2 px-3 text-[14px] max-[760px]:h-11",
  buttonLine:
    "focus-ring inline-flex h-9 items-center justify-center rounded-control border border-border-strong px-4 text-[13px] font-medium text-text-secondary transition-colors hover:text-text-primary max-[760px]:h-11 max-[760px]:flex-1",
  buttonPrimary:
    "focus-ring inline-flex h-9 items-center justify-center rounded-control bg-primary-btn px-4 text-[13px] font-semibold text-primary-btn-fg transition-colors hover:bg-primary-btn-hover disabled:cursor-default disabled:opacity-45 max-[760px]:h-11 max-[760px]:flex-1",
  /** Padding of the body and of the footer. */
  side: "px-5 max-[760px]:px-4",
  footer: "flex flex-wrap items-center justify-end gap-2 px-5 pb-5 pt-4 max-[760px]:px-4",
} as const;

interface SocleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Read by screen readers only: what the window is for. */
  description: string;
  /** The button that opened the window: it gets the focus back on close. */
  returnFocusTo: RefObject<HTMLElement | null>;
  /** Written under the content when the data is a stand-in (the `/socle` demo). */
  demoNote?: string;
  /** `wide` (760 px) for a window that holds a chart; the default 460 px suits a form. */
  size?: "default" | "wide";
  children: ReactNode;
}

/**
 * The window of the socle's small flows (alert, track): a centred dialog, a
 * sheet from the bottom on a phone. It is the site's `Dialog`: focus trapped,
 * Escape closes, the focus goes back to the control that opened it. The first
 * element marked `data-autofocus` takes the focus on open. It steps aside
 * while Privy's sign-in window is open and comes back after it, so the two
 * focus traps never fight.
 */
export function SocleDialog({ open, onOpenChange, title, description, returnFocusTo, demoNote, size = "default", children }: SocleDialogProps) {
  const { isOpen: privyOpen } = useModalStatus();
  const content = useRef<HTMLDivElement>(null);

  return (
    <Dialog open={open && !privyOpen} onOpenChange={onOpenChange}>
      <DialogContent
        ref={content}
        hideClose
        overlayClassName="socle-dialog-veil bg-base/75 backdrop-blur-[3px]"
        className={cn(
          size === "wide" ? "max-w-[760px]" : "max-w-[460px]",
          "socle-dialog flex max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] flex-col gap-0 overflow-y-auto rounded-panel border-border-subtle bg-surface p-0 text-text-primary backdrop-blur-none",
          // On a phone: a sheet from the bottom, full width.
          "max-[760px]:bottom-0 max-[760px]:left-0 max-[760px]:top-auto max-[760px]:max-h-[92dvh] max-[760px]:w-full max-[760px]:max-w-none max-[760px]:translate-x-0 max-[760px]:translate-y-0 max-[760px]:rounded-b-none",
          "max-[760px]:data-[state=open]:slide-in-from-left-0 max-[760px]:data-[state=open]:slide-in-from-top-0 max-[760px]:data-[state=open]:zoom-in-100 max-[760px]:data-[state=closed]:slide-out-to-left-0 max-[760px]:data-[state=closed]:slide-out-to-top-0 max-[760px]:data-[state=closed]:zoom-out-100"
        )}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (content.current?.querySelector<HTMLElement>("[data-autofocus]") ?? content.current)?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusTo.current?.focus();
        }}
      >
        <div className="flex shrink-0 items-center gap-3 pb-4 pl-5 pr-3 pt-4 max-[760px]:pl-4 max-[760px]:pr-2">
          <DialogTitle className="mr-auto text-[17px] font-semibold leading-6 tracking-normal">{title}</DialogTitle>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
            className="focus-ring inline-flex h-9 w-9 items-center justify-center rounded-control text-text-secondary hover:bg-surface-2 hover:text-text-primary max-[760px]:h-11 max-[760px]:w-11"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <DialogDescription className="sr-only">{description}</DialogDescription>
        {children}
        {demoNote && <p className={cn("border-t border-dashed border-border-subtle py-3 text-[12px] leading-4 text-text-tertiary", dialogStyle.side)}>{demoNote}</p>}
      </DialogContent>
    </Dialog>
  );
}
