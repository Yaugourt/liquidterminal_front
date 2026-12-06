"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { usePrivy, useSignedOut } from "@/services/auth/privy";
import { useWallets } from "@/store/use-wallets";
import { useWalletsRead, type TrackListChoice } from "@/store/use-wallets-read";
import { showXpGainToast } from "@/components/xp";
import { toast } from "sonner";

/** The most wallets one account may track (`WALLET_LIMIT_EXCEEDED` on the backend). */
export const TRACK_WALLET_LIMIT = 25;

/** What a track button and its window know about the visitor's tracked wallets. */
export interface TrackSource {
  /**
   * `signed-out`: no account, nothing is read. `loading`: the account is being
   * checked or the wallets are being read. `error`: the read failed. `ready`:
   * the tracked wallets are known.
   */
  status: "signed-out" | "loading" | "error" | "ready";
  /** Whether this address is among the visitor's tracked wallets (case does not matter). */
  isTracked: (address: string) => boolean;
  /** How many wallets are tracked, out of `limit`. */
  count: number;
  limit: number;
  /** Asks for the wallets to be read (every button calls it; one request is made). */
  prepare: () => void;
  /** Reads them again: the Retry button. */
  reload: () => void;
  /** The visitor's own track lists. Rejects when the read fails. */
  lists: () => Promise<readonly TrackListChoice[]>;
  /** Tracks the address, in a list or only among all wallets. Resolves true once it is tracked, false when it failed (the user was told). */
  track: (address: string, listId?: number) => Promise<boolean>;
  /** The sign-in window. */
  connect: () => void;
  /** Said in the window when the data is a stand-in (the `/socle` demo). */
  demoNote?: string;
}

const TrackSourceContext = createContext<TrackSource | null>(null);

/** Replaces the real source below it: the `/socle` demo gives its fake in-memory one. */
export function TrackSourceProvider({ source, children }: { source: TrackSource; children: ReactNode }) {
  return <TrackSourceContext.Provider value={source}>{children}</TrackSourceContext.Provider>;
}

/** The real source: the account's tracked wallets and lists, through the tracker's own stores. */
function useRealTrackSource(): TrackSource {
  const { authenticated, login } = usePrivy();
  // Known to be signed out (Privy says so, or this browser holds no session at all): the prompt shows at once.
  const signedOut = useSignedOut();
  const wallets = useWallets((s) => s.wallets);
  const addWallet = useWallets((s) => s.addWallet);
  const readStatus = useWalletsRead((s) => s.status);
  const ensureWallets = useWalletsRead((s) => s.ensureWallets);
  const ensureLists = useWalletsRead((s) => s.ensureLists);

  // Stable while the account is the same: buttons call it from an effect.
  const prepare = useCallback(() => {
    if (authenticated) void ensureWallets();
  }, [authenticated, ensureWallets]);

  return useMemo<TrackSource>(() => {
    const status: TrackSource["status"] = authenticated ? (readStatus === "ready" ? "ready" : readStatus === "error" ? "error" : "loading") : signedOut ? "signed-out" : "loading";
    const tracked = new Set(wallets.map((wallet) => wallet.address.toLowerCase()));
    return {
      status,
      isTracked: (address) => tracked.has(address.toLowerCase()),
      count: authenticated ? wallets.length : 0,
      limit: TRACK_WALLET_LIMIT,
      prepare,
      reload: () => {
        useWalletsRead.setState({ loadedAt: 0 });
        void ensureWallets();
      },
      lists: () => ensureLists(),
      track: async (address, listId) => {
        try {
          // The store tells the visitor why when it fails (limit reached, already tracked), so there is no second message here.
          const result = await addWallet(address, `Wallet ${address.slice(0, 6)}...${address.slice(-4)}`, listId);
          toast.success("Wallet added to your track list");
          if (result?.xpGranted && result.xpGranted > 0) showXpGainToast(result.xpGranted, "Wallet tracked");
          return true;
        } catch {
          return false;
        }
      },
      connect: () => login(),
    };
  }, [authenticated, signedOut, readStatus, wallets, prepare, addWallet, ensureWallets, ensureLists, login]);
}

/** The track source of the page: the demo's when a provider gives one, else the real one. */
export function useTrackSource(): TrackSource {
  const provided = useContext(TrackSourceContext);
  const real = useRealTrackSource();
  return provided ?? real;
}
