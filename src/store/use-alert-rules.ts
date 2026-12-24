import { create } from "zustand";
import {
  createAlertRule,
  deleteAlertRule,
  getAlertRules,
  type AlertRule,
  type AlertRuleType,
  type AlertRulesState,
} from "../services/market/tracker/walletlist.service";

/**
 * The signed-in visitor's alert rules, read once and shared by every alert
 * bell of the page: a page with 20 bells makes one `GET /alerts/rules`, not
 * 20. Not persisted (a rule list is the account's, and it is cheap to read).
 * Emptied with the other per-account stores (`reset-user-stores.ts`).
 */
interface AlertRulesStore {
  /** `loading` is only the first read; a refresh keeps showing the rules it has. */
  status: "idle" | "loading" | "ready" | "error";
  /** The rules, the plan limit and the Telegram link, as the API gave them. */
  data: AlertRulesState | null;
  /** When `data` was read, to refresh a list that has been kept for long. */
  loadedAt: number;

  /** Reads the rules unless a read is under way or a recent one is kept: every bell may call it. */
  ensureLoaded: () => Promise<void>;
  /** Reads them again now (the Retry button, after the Telegram link). */
  reload: () => Promise<void>;
  create: (type: AlertRuleType, params: Record<string, unknown>) => Promise<AlertRule>;
  remove: (id: string) => Promise<void>;
}

/** A list read (or a read that failed) this recently is not read again by the next page's bells. */
const FRESH_MS = 30_000;

export const initialAlertRulesData = { status: "idle" as const, data: null, loadedAt: 0 };

let inflight: Promise<void> | null = null;
/** Bumped when the stores are emptied: an answer for the previous account is dropped. */
let generation = 0;

export const useAlertRules = create<AlertRulesStore>()((set, get) => {
  const read = (): Promise<void> => {
    if (inflight) return inflight;
    const mine = generation;
    set((state) => ({ status: state.data ? state.status : "loading" }));
    inflight = getAlertRules()
      .then((data) => {
        if (mine === generation) set({ status: "ready", data, loadedAt: Date.now() });
      })
      .catch(() => {
        // Stamped too: a failed read is not retried by every bell, only after FRESH_MS or by the Retry button.
        if (mine === generation) set((state) => ({ status: state.data ? "ready" : "error", loadedAt: Date.now() }));
      })
      .finally(() => {
        inflight = null;
      });
    return inflight;
  };

  return {
    ...initialAlertRulesData,

    ensureLoaded: () => {
      const { status, loadedAt } = get();
      if ((status === "ready" || status === "error") && Date.now() - loadedAt < FRESH_MS) return Promise.resolve();
      return read();
    },
    reload: read,

    create: async (type, params) => {
      const rule = await createAlertRule(type, params);
      set((state) => ({ data: state.data ? { ...state.data, rules: [...state.data.rules, rule] } : state.data }));
      return rule;
    },
    remove: async (id) => {
      await deleteAlertRule(id);
      set((state) => ({ data: state.data ? { ...state.data, rules: state.data.rules.filter((rule) => rule.id !== id) } : state.data }));
    },
  };
});

/** Empties the store for a new account; a read still in flight is ignored when it lands. */
export function resetAlertRules(): void {
  generation += 1;
  inflight = null;
  useAlertRules.setState(initialAlertRulesData);
}
