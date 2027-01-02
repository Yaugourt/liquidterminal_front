"use client";

import { useEffect, useId, useState, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { cn } from "@/lib/utils";
import { SocleDialog, dialogStyle } from "../SocleDialog";
import { useTrackSource, type TrackSource } from "./track-source";
import type { TrackListChoice } from "@/store/use-wallets-read";

const { field, fieldLabel, lockedRow, buttonLine, buttonPrimary, side, footer: footerClass } = dialogStyle;
const TRACKED_HREF = "/market/tracker/my-wallets";

/** Where to put the wallet: all wallets, or one of the visitor's lists. `null` is "all wallets". */
function Destination({ lists, value, onChange }: { lists: readonly TrackListChoice[]; value: number | null; onChange: (id: number | null) => void }) {
  const name = useId();
  const options: { id: number | null; label: string }[] = [{ id: null, label: "All wallets" }, ...lists.map((list) => ({ id: list.id, label: list.name }))];
  return (
    <fieldset className={field}>
      <legend className={cn(fieldLabel, "mb-1.5")}>Put it in</legend>
      <div className="grid gap-1.5">
        {options.map((option, index) => (
          <label
            key={option.id ?? "all"}
            className="flex h-10 cursor-pointer items-center gap-3 rounded-control border border-border-subtle px-3 text-[14px] text-text-primary has-[:checked]:border-brand/50 has-[:checked]:bg-brand/10 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand max-[760px]:h-11"
          >
            <input
              type="radio"
              name={name}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              data-autofocus={index === 0 || undefined}
              className="h-4 w-4 shrink-0 accent-brand"
            />
            <span className="min-w-0 truncate">{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Skeleton() {
  return (
    <div role="status" aria-busy className="grid gap-3">
      <span className="sr-only">Loading your wallets</span>
      {[0, 1].map((k) => (
        <div key={k} className="h-10 animate-pulse rounded-control bg-surface-2 motion-reduce:animate-none" />
      ))}
    </div>
  );
}

interface BodyProps {
  address: string;
  /** The lists the button already read before opening, so the choice shows with no flash. */
  initialLists: readonly TrackListChoice[] | null;
  source: TrackSource;
  onClose: () => void;
}

/** The window's content for the state of the visitor's account, in the order of the design. */
function TrackBody({ address, initialLists, source, onClose }: BodyProps) {
  const [lists, setLists] = useState<readonly TrackListChoice[] | null>(initialLists);
  const [destination, setDestination] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const wallet = (
    <div className={field}>
      <span className={fieldLabel}>Wallet</span>
      <div className={cn(lockedRow, "mono")}>{truncateAddress(address)}</div>
    </div>
  );
  const message = (text: string, role?: "alert") => (
    <p role={role} className="text-[13px] leading-5 text-text-secondary">
      {text}
    </p>
  );
  const footer = (children: ReactNode) => <div className={footerClass}>{children}</div>;
  const ready = source.status === "ready";
  const tracked = ready && source.isTracked(address);
  const full = ready && source.count >= source.limit;

  // The lists are read once the account is known (the window may have been opened signed out, then the visitor connected).
  const { lists: readLists } = source;
  const wantsLists = ready && !tracked && !full;
  useEffect(() => {
    if (!wantsLists) return;
    let live = true;
    readLists().then(
      (value) => live && setLists(value),
      // No lists is not a reason to refuse: the wallet can still go to all wallets.
      () => live && setLists([])
    );
    return () => {
      live = false;
    };
  }, [wantsLists, readLists]);

  if (source.status === "signed-out") {
    return (
      <>
        <div className={cn("grid gap-4", side)}>
          {wallet}
          {message("Tracking needs an account. Connect to track this wallet.")}
        </div>
        {footer(
          <>
            <button type="button" onClick={onClose} className={buttonLine}>
              Cancel
            </button>
            <button type="button" data-autofocus onClick={() => source.connect()} className={buttonPrimary}>
              Connect
            </button>
          </>
        )}
      </>
    );
  }

  if (source.status === "loading") {
    return (
      <div className={side}>
        <Skeleton />
      </div>
    );
  }

  if (source.status === "error") {
    return (
      <>
        <div className={cn("grid gap-4", side)}>
          {wallet}
          {message("Could not load your wallets.", "alert")}
        </div>
        {footer(
          <>
            <button type="button" onClick={onClose} className={buttonLine}>
              Close
            </button>
            <button type="button" data-autofocus onClick={source.reload} className={buttonPrimary}>
              Retry
            </button>
          </>
        )}
      </>
    );
  }

  if (tracked || full) {
    return (
      <>
        <div className={cn("grid gap-4", side)}>
          {wallet}
          {tracked ? (
            message("This wallet is already in your track list.")
          ) : (
            <p className="text-[13px] leading-5 text-text-secondary">
              <b className="mono font-medium text-text-primary">
                {source.count}/{source.limit}
              </b>{" "}
              wallets tracked. Remove one to track another.
            </p>
          )}
        </div>
        {footer(
          <>
            <button type="button" onClick={onClose} className={buttonLine}>
              Close
            </button>
            <Link href={TRACKED_HREF} onClick={onClose} data-autofocus className={cn(buttonPrimary, "no-underline")}>
              Open track list
            </Link>
          </>
        )}
      </>
    );
  }

  const submit = async () => {
    setSaving(true);
    const done = await source.track(address, destination ?? undefined);
    setSaving(false);
    if (done) onClose();
  };

  return (
    <>
      <div className={cn("grid gap-4", side)}>
        {wallet}
        {lists === null ? <Skeleton /> : lists.length > 0 && <Destination lists={lists} value={destination} onChange={setDestination} />}
      </div>
      <div className={cn(footerClass, "justify-between")}>
        <span className="text-[13px] leading-5 text-text-secondary max-[760px]:basis-full">
          <span className="mono">
            {source.count}/{source.limit}
          </span>{" "}
          wallets
        </span>
        <span className="flex flex-1 justify-end gap-2 max-[760px]:basis-full">
          <button type="button" onClick={onClose} className={buttonLine}>
            Cancel
          </button>
          <button type="button" onClick={() => void submit()} disabled={saving || lists === null} data-autofocus={lists !== null && lists.length === 0 ? true : undefined} className={buttonPrimary}>
            {saving ? "Tracking" : "Track wallet"}
          </button>
        </span>
      </div>
    </>
  );
}

interface TrackDialogProps {
  address: string;
  /** The lists the button read before opening; null when the window opens first (signed out, reading). */
  initialLists: readonly TrackListChoice[] | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The button that opened the window: it gets the focus back on close. */
  returnFocusTo: RefObject<HTMLElement | null>;
}

/**
 * The window of a track button: signed out (one line and Connect, no form),
 * reading, failed (Retry), already tracked or 25 of 25 (the way to the track
 * list), then the choice of where to put the wallet and the Track button. Its
 * chrome is `SocleDialog`.
 */
export function TrackDialog({ address, initialLists, open, onOpenChange, returnFocusTo }: TrackDialogProps) {
  const source = useTrackSource();
  const { prepare } = source;
  useEffect(() => {
    if (open) prepare();
  }, [open, prepare]);

  return (
    <SocleDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Track ${truncateAddress(address)}`}
      description="Add this wallet to your track list, in all wallets or in one of your lists."
      returnFocusTo={returnFocusTo}
      demoNote={source.demoNote}
    >
      <TrackBody address={address} initialLists={initialLists} source={source} onClose={() => onOpenChange(false)} />
    </SocleDialog>
  );
}
