"use client";

import { useMemo, useState } from "react";
import { PageSection } from "@/components/common";
import { AddressDisplay } from "@/components/ui/address-display";
import type { TrackListChoice } from "@/store/use-wallets-read";
import { TrackButton } from "../TrackButton";
import { TrackSourceProvider, type TrackSource } from "../track/track-source";
import { DemoGroup } from "./DemoGroup";

const noop = () => undefined;
const chip =
  "focus-ring inline-flex h-8 items-center rounded-control border border-border-strong px-3 text-[13px] font-medium text-text-secondary hover:text-text-primary aria-pressed:border-brand/50 aria-pressed:bg-brand/10 aria-pressed:text-text-primary";

// Made-up addresses: this block never reads a real account.
const FRESH = "0x1111111111111111111111111111111111111111";
const KNOWN = "0x2222222222222222222222222222222222222222";
const TRACKED_AT_START = [KNOWN];

const SIGNED_OUT: TrackSource = {
  status: "signed-out",
  isTracked: () => false,
  count: 0,
  limit: 25,
  prepare: noop,
  reload: noop,
  lists: () => Promise.resolve([]),
  track: () => Promise.resolve(false),
  connect: noop,
};

type DemoState = "no-lists" | "two-lists" | "full" | "loading" | "error";
const STATES: { id: DemoState; label: string }[] = [
  { id: "no-lists", label: "No track list" },
  { id: "two-lists", label: "Two track lists" },
  { id: "full", label: "25 of 25" },
  { id: "loading", label: "Reading" },
  { id: "error", label: "Could not read" },
];
const LISTS: Record<DemoState, readonly TrackListChoice[]> = {
  "no-lists": [],
  "two-lists": [
    { id: 1, name: "Whales" },
    { id: 2, name: "Market makers" },
  ],
  full: [],
  loading: [],
  error: [],
};

/** Fake signed-in source: tracking works on a set in memory, so every path can be tried. */
function useDemoSource(state: DemoState): TrackSource {
  const [tracked, setTracked] = useState<readonly string[]>(() => (state === "full" ? [...TRACKED_AT_START, ...Array.from({ length: 24 }, (_, i) => `0x${String(i).padStart(40, "0")}`)] : TRACKED_AT_START));
  return useMemo<TrackSource>(
    () => ({
      status: state === "loading" ? "loading" : state === "error" ? "error" : "ready",
      isTracked: (address) => tracked.includes(address),
      count: tracked.length,
      limit: 25,
      prepare: noop,
      reload: noop,
      lists: async () => LISTS[state],
      track: async (address) => {
        // A short wait, so that the pending state can be seen.
        await new Promise((resolve) => setTimeout(resolve, 600));
        setTracked((current) => [...current, address]);
        return true;
      },
      connect: noop,
      demoNote: "Demo: stand-in account, in memory. Nothing is saved or sent.",
    }),
    [state, tracked]
  );
}

function SignedInRow({ state }: { state: DemoState }) {
  const source = useDemoSource(state);
  return (
    <TrackSourceProvider source={source}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px] text-text-secondary">
        <span className="flex items-center gap-2">
          <TrackButton address={FRESH} />
          not tracked
        </span>
        <span className="flex items-center gap-2">
          <TrackButton address={KNOWN} />
          tracked
        </span>
        <span className="flex items-center gap-2">
          <TrackButton address={FRESH} variant="full" />
          full form
        </span>
        <span className="flex items-center gap-2" data-demo="track-address">
          <AddressDisplay address={FRESH} trackable />
          address, trackable
        </span>
      </div>
    </TrackSourceProvider>
  );
}

function SignedInDemo() {
  const [state, setState] = useState<DemoState>("two-lists");
  // Remount on a state change so the stand-in list of tracked wallets starts again from that state.
  return (
    <div className="space-y-3">
      <div role="group" aria-label="State of the stand-in account" className="flex flex-wrap gap-2">
        {STATES.map((option) => (
          <button key={option.id} type="button" aria-pressed={state === option.id} onClick={() => setState(option.id)} className={chip}>
            {option.label}
          </button>
        ))}
      </div>
      <SignedInRow key={state} state={state} />
    </div>
  );
}

/**
 * Block of the demo page for the track button: the signed-out path, a
 * stand-in signed-in account with every state of the window, and the address
 * with and without its opt-in `trackable` prop.
 */
export function TrackBlock() {
  return (
    <PageSection title="Track" className="space-y-8">
      <DemoGroup title="Signed out (a real visitor with no account sees this): one line and Connect, no form">
        <TrackSourceProvider source={SIGNED_OUT}>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px] text-text-secondary">
            <span className="flex items-center gap-2">
              <TrackButton address={FRESH} />
              icon
            </span>
            <span className="flex items-center gap-2">
              <TrackButton address={FRESH} variant="full" />
              full form
            </span>
          </div>
        </TrackSourceProvider>
      </DemoGroup>

      <DemoGroup title="Signed in, stand-in account (DEMO data kept in memory): pick a state, press a button, track a wallet">
        <SignedInDemo />
      </DemoGroup>

      <DemoGroup title="AddressDisplay: unchanged without the prop, a track button after the copy button with it">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-[13px] text-text-secondary">
          <span data-demo="address-plain" className="flex items-center gap-2">
            <AddressDisplay address={FRESH} />
            without <span className="mono">trackable</span>
          </span>
          <span data-demo="address-trackable" className="flex items-center gap-2">
            <AddressDisplay address={FRESH} trackable />
            with <span className="mono">trackable</span> (real account: signed out here)
          </span>
        </div>
      </DemoGroup>
    </PageSection>
  );
}
