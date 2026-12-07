"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { TrackIcon } from "./panel-icons";
import { PanelToolButton, panelToolClasses } from "./PanelToolButton";
import { useTrackSource } from "./track/track-source";
import type { TrackListChoice } from "@/store/use-wallets-read";

// The window is only needed once someone presses the button: a table with 50 of them loads none of it.
const TrackDialog = dynamic(() => import("./track/TrackDialog").then((m) => m.TrackDialog), { ssr: false });

/** Where a tracked wallet is managed. */
const TRACKED_HREF = "/market/tracker/my-wallets";

interface TrackButtonProps {
  address: string;
  /** `icon`: a 24 px square for a table row or an address. `full`: the same tool with the word "Track" (icon only on a phone). */
  variant?: "icon" | "full";
}

/**
 * Tracks a wallet in the visitor's track list, from anywhere an address shows.
 * Three states: not tracked (outline bookmark), pending (while the wallets or
 * lists are read or the wallet is being added: disabled, `aria-busy`) and
 * tracked (filled bookmark, a link to the track list). A visitor with track
 * lists is asked where to put it, a visitor with none (or with a failed lists
 * read) tracks straight into all wallets. Signed out, it opens a window with
 * one line and Connect, never a form, and makes no request. The 25 wallets
 * limit is said before the visitor hits it. The existing tracker services and
 * stores do the work: no new route.
 */
export function TrackButton({ address, variant = "icon" }: TrackButtonProps) {
  const source = useTrackSource();
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // Mounted at the first press and kept, so the window closes with its own exit and hands the focus back.
  const [mounted, setMounted] = useState(false);
  // Between the press and the answer: the lists are being read, or the wallet is being added.
  const [working, setWorking] = useState(false);
  // The lists read by the press, handed to the window so that its choice shows with no flash.
  const [readLists, setReadLists] = useState<readonly TrackListChoice[] | null>(null);

  const { prepare } = source;
  useEffect(() => prepare(), [prepare]);

  const short = truncateAddress(address);
  const tracked = source.status === "ready" && source.isTracked(address);
  const waiting = working || source.status === "loading";
  const compact = variant === "icon";
  const sizeClass = compact ? "relative h-6 min-w-6 w-6 border-transparent px-0 after:absolute after:-inset-2 max-[760px]:h-6 max-[760px]:w-6" : undefined;

  if (tracked) {
    return (
      <Link
        href={TRACKED_HREF}
        aria-label={`${short} is tracked. Open your track list`}
        title={`Tracked: open your track list`}
        className={cn(panelToolClasses, "border-brand/35 text-brand", sizeClass)}
      >
        <TrackIcon filled />
        {!compact && <span className="max-[760px]:hidden">Tracked</span>}
      </Link>
    );
  }

  const openWindow = () => {
    setMounted(true);
    setOpen(true);
  };

  const press = async () => {
    // Anything but a ready account with room left goes through the window, which says what is wrong.
    if (source.status !== "ready" || source.count >= source.limit) {
      setReadLists(null);
      return openWindow();
    }
    setWorking(true);
    try {
      const lists = await source.lists().catch(() => []);
      if (lists.length > 0) {
        setReadLists(lists);
        return openWindow();
      }
      await source.track(address);
    } finally {
      setWorking(false);
    }
  };

  return (
    <>
      <PanelToolButton
        ref={opener}
        label={`Track ${short}`}
        icon={<TrackIcon />}
        text={compact ? undefined : "Track"}
        disabled={working}
        aria-busy={waiting || undefined}
        aria-haspopup="dialog"
        onClick={() => void press()}
        className={cn(sizeClass, waiting && "animate-pulse motion-reduce:animate-none")}
      />
      {mounted && <TrackDialog address={address} initialLists={readLists} open={open} onOpenChange={setOpen} returnFocusTo={opener} />}
    </>
  );
}
