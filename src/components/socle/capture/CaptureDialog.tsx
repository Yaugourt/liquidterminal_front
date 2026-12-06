"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import type { PanelContextValue } from "../Panel";
import { sourceLabels } from "../sources";
import type { CaptureResult } from "./capture-image";
import type { CaptureOptions } from "./CaptureButton";

interface CaptureDialogProps {
  open: boolean;
  panel: PanelContextValue;
  options: CaptureOptions;
  onOpenChange: (open: boolean) => void;
  /** The button that opened the dialog: it gets the focus back on close. */
  returnFocusTo: RefObject<HTMLButtonElement | null>;
}

type Phase = "idle" | "rendering" | "ready" | "failed";

const button =
  "focus-ring inline-flex h-9 items-center justify-center whitespace-nowrap rounded-control border border-border-strong px-3.5 text-[13px] font-medium text-text-secondary transition-colors hover:text-text-primary disabled:cursor-default disabled:opacity-45 disabled:hover:text-text-secondary max-[760px]:h-11 max-[760px]:flex-1";
const primary =
  "focus-ring inline-flex h-9 items-center justify-center whitespace-nowrap rounded-control bg-primary-btn px-3.5 text-[13px] font-semibold text-primary-btn-fg transition-colors hover:bg-primary-btn-hover disabled:cursor-default disabled:opacity-45 max-[760px]:h-11 max-[760px]:flex-1";

/** The line at the right of the foot of the image: the panel's own stamp (live panels say when the image was made). */
function readText(panel: PanelContextValue): string {
  if (panel.source && panel.status === "stale" && panel.readAt != null) return `Stale · read ${formatReadTime(panel.readAt, "stamp")}`;
  if (panel.status === "partial" && panel.readAt != null) return `Partial · read ${formatReadTime(panel.readAt, "stamp")}`;
  if (panel.readAt == null) return `Captured ${formatReadTime(Date.now(), "stamp")}`;
  return `Read ${formatReadTime(panel.readAt, "stamp")}`;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.png`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * The dialog of the Capture: the image of the panel as it will be shared
 * (title, figures, drawing in its capture form, source and read time, the
 * Liquid Terminal mark and address), with the three actions: copy the image,
 * download the PNG, copy a link that reopens this panel. The dialog is the
 * site's `Dialog`: the focus is trapped inside and goes back to the button.
 */
export function CaptureDialog({ open, panel, options, onOpenChange, returnFocusTo }: CaptureDialogProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<CaptureResult | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const filename = options.filename ?? panel.id;
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setPhase("rendering");
    setResult(null);
    (async () => {
      let blob: Blob;
      let meta: Omit<CaptureResult, "blob">;
      try {
        const { renderPanelCapture } = await import("./capture-image");
        const made = await renderPanelCapture({
          panelId: panel.id,
          title: panel.title,
          suffix: panel.suffix,
          claim: options.claim,
          sourceText: `Source: ${sourceLabels(panel.source)}`,
          readText: readText(panel),
        });
        ({ blob, ...meta } = made);
      } catch (error) {
        // The browser cannot draw it: a server tile of the same panel, when the page names one.
        if (!options.tileSrc) throw error;
        const response = await fetch(options.tileSrc);
        if (!response.ok) throw new Error(`tile ${response.status}`);
        blob = await response.blob();
        meta = { width: 1200, height: 675, scale: 1, fits: true, minTextPx: 0, tableRows: 0, firstRow: "" };
      }
      if (cancelled) return;
      if (last.current) URL.revokeObjectURL(last.current);
      last.current = URL.createObjectURL(blob);
      setUrl(last.current);
      setResult({ blob, ...meta });
      setPhase("ready");
    })().catch((error: unknown) => {
      if (cancelled) return;
      console.error("Capture failed", error);
      setPhase("failed");
      toast.error("Could not render the image");
    });
    return () => {
      cancelled = true;
    };
    // The image is made once per opening: the panel does not change while the dialog covers it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => () => { if (last.current) URL.revokeObjectURL(last.current); }, []);

  const copyImage = async () => {
    if (!result) return;
    try {
      // The clipboard takes images in Chromium; elsewhere the file is downloaded rather than lost.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": result.blob })]);
      toast.success("Image copied, paste it in your post");
    } catch {
      download(result.blob, filename);
      toast.success("Image downloaded");
    }
  };

  const copyLink = async () => {
    const link = new URL(window.location.href);
    link.searchParams.set("capture", panel.id);
    link.hash = panel.id;
    try {
      await navigator.clipboard.writeText(link.toString());
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link", { description: link.toString() });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[calc(100vw-24px)] max-w-[960px] gap-3 p-4 sm:p-5"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusTo.current?.focus();
        }}
      >
        <DialogTitle className="pr-8 text-[16px] leading-6">
          Capture <span className="font-normal text-text-secondary">{panel.title}</span>
        </DialogTitle>
        <DialogDescription className="sr-only">The image of this panel, 1200 by 675 pixels, with its source and read time. Copy it, download it, or copy a link to this panel.</DialogDescription>
        <div
          aria-busy={phase === "rendering"}
          className="relative aspect-[1200/675] w-full overflow-hidden rounded-[3px] border border-border-subtle bg-base"
        >
          {url && phase === "ready" && result && (
            // eslint-disable-next-line @next/next/no-img-element -- a blob made in this page, not a file to optimise
            <img
              src={url}
              alt={`Image of ${panel.title}: figures and drawing, with source and read time`}
              width={result.width}
              height={result.height}
              data-capture-image
              data-capture-scale={result.scale.toFixed(3)}
              data-capture-fits={String(result.fits)}
              data-capture-min-text={result.minTextPx.toFixed(1)}
              data-capture-table-rows={result.tableRows}
              data-capture-first-row={result.firstRow}
              className="h-full w-full"
            />
          )}
          {phase === "rendering" && <div className="absolute inset-0 flex items-center justify-center text-[13px] text-text-secondary">Drawing the image</div>}
          {phase === "failed" && (
            <div role="alert" className="absolute inset-0 flex items-center justify-center p-4 text-center text-[13px] text-text-secondary">
              Could not draw this image in your browser
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 max-[760px]:flex-col max-[760px]:items-stretch">
          <span className="mono mr-auto text-[12px] text-text-tertiary max-[760px]:order-last max-[760px]:text-center">PNG · 1200 × 675</span>
          <div className="flex items-center gap-2 max-[760px]:w-full">
            <button type="button" className={button} onClick={copyLink}>
              Copy link
            </button>
            <button type="button" className={button} disabled={phase !== "ready"} onClick={() => result && download(result.blob, filename)}>
              Download
            </button>
            <button type="button" className={primary} disabled={phase !== "ready"} onClick={copyImage}>
              Copy image
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
