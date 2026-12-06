import { create } from "zustand";
import { getUserWalletLists } from "../services/market/tracker/walletlist.service";
import { useWallets } from "./use-wallets";

/** A track list the visitor can put a wallet in. */
export interface TrackListChoice {
  id: number;
  name: string;
}

/**
 * The read of the visitor's tracked wallets and track lists for the track
 * buttons. A page with 50 buttons (a table of addresses) makes one wallets
 * read and, only when a visitor starts to track, one lists read: both are
 * single-flight and kept for 30 s. The wallets themselves stay in `useWallets`
 * (the tracker page's own store); this one only knows whether they were read
 * for this account. Emptied by `resetUserStores` on an account change.
 */
interface WalletsReadStore {
  status: "idle" | "loading" | "ready" | "error";
  loadedAt: number;
  /** Reads the wallets unless a read is under way or a recent one is kept. */
  ensureWallets: () => Promise<void>;
  /** The visitor's own track lists (id and name), kept 30 s. Rejects when the read fails. */
  ensureLists: () => Promise<readonly TrackListChoice[]>;
}

const FRESH_MS = 30_000;

export const initialWalletsReadData = { status: "idle" as const, loadedAt: 0 };

let walletsInflight: Promise<void> | null = null;
let lists: { at: number; value: readonly TrackListChoice[] } | null = null;
let listsInflight: Promise<readonly TrackListChoice[]> | null = null;
/** Bumped when the stores are emptied: an answer meant for the previous account is dropped. */
let generation = 0;

export const useWalletsRead = create<WalletsReadStore>()((set, get) => ({
  ...initialWalletsReadData,

  ensureWallets: () => {
    const { status, loadedAt } = get();
    if ((status === "ready" || status === "error") && Date.now() - loadedAt < FRESH_MS) return Promise.resolve();
    if (walletsInflight) return walletsInflight;
    const mine = generation;
    set((state) => ({ status: state.status === "ready" ? "ready" : "loading" }));
    walletsInflight = useWallets
      .getState()
      .reloadWallets()
      .then(() => {
        // The wallets store keeps its own error and never throws: its `error` field says whether the read worked.
        if (mine === generation) set({ status: useWallets.getState().error ? "error" : "ready", loadedAt: Date.now() });
      })
      .finally(() => {
        walletsInflight = null;
      });
    return walletsInflight;
  },

  ensureLists: () => {
    if (lists && Date.now() - lists.at < FRESH_MS) return Promise.resolve(lists.value);
    if (listsInflight) return listsInflight;
    const mine = generation;
    listsInflight = getUserWalletLists({ limit: 20 })
      .then((response) => {
        const value = response.data.map((list) => ({ id: list.id, name: list.name }));
        if (mine === generation) lists = { at: Date.now(), value };
        return value;
      })
      .finally(() => {
        listsInflight = null;
      });
    return listsInflight;
  },
}));

/** Drops the kept reads when the account changes, and ignores the ones still in flight. */
export function resetWalletsRead(): void {
  generation += 1;
  walletsInflight = null;
  listsInflight = null;
  lists = null;
  useWalletsRead.setState(initialWalletsReadData);
}
