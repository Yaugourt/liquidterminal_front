"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePanelContext } from "../Panel";
import { CameraIcon } from "../panel-icons";
import { PanelToolButton } from "../PanelToolButton";
import { CaptureDialog } from "./CaptureDialog";

/** What a page can say about the image of one of its panels. */
export interface CaptureOptions {
  /** Name of the downloaded file, without extension. Default: the panel id. */
  filename?: string;
  /**
   * The one sentence printed under the title in the image (never on screen). Optional: a panel
   * with no sentence gives an image of title, figures, drawing, source and time.
   */
  claim?: string;
  /**
   * A server tile (`/api/tile/*`) that draws the same panel. Used only when the browser cannot
   * draw the image itself (some Safari versions refuse the canvas).
   */
  tileSrc?: string;
}

const PARAM = "capture";

/**
 * The Capture button of a panel head and the dialog it opens. Disabled while
 * the panel shows no data (loading, empty, failed). A link made with "Copy
 * link" carries `?capture=<panel id>`: the page opens, scrolls to the panel
 * and opens this dialog (once, and the parameter is dropped when it closes).
 */
export function CaptureButton(options: CaptureOptions) {
  const panel = usePanelContext();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const showsData = panel?.showsData ?? false;
  const id = panel?.id;

  // Open from the address, once the panel has its data.
  const handled = useRef(false);
  useEffect(() => {
    if (handled.current || !showsData || !id) return;
    if (new URLSearchParams(window.location.search).get(PARAM) === id) {
      handled.current = true;
      document.getElementById(id)?.scrollIntoView({ block: "center" });
      setOpen(true);
    }
  }, [showsData, id]);

  const onOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (!next) {
      const url = new URL(window.location.href);
      if (url.searchParams.has(PARAM)) {
        url.searchParams.delete(PARAM);
        window.history.replaceState(window.history.state, "", url);
      }
    }
  }, []);

  if (!panel) return null;
  return (
    <>
      <PanelToolButton ref={opener} label="Capture this panel" icon={<CameraIcon />} text="Capture" disabled={!showsData} onClick={() => setOpen(true)} aria-haspopup="dialog" />
      <CaptureDialog open={open} panel={panel} options={options} onOpenChange={onOpenChange} returnFocusTo={opener} />
    </>
  );
}
