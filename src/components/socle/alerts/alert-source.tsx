"use client";

import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { usePrivy, useSignedOut } from "@/services/auth/privy";
import { useAlertRules } from "@/store/use-alert-rules";
import type { AlertRule, AlertRuleType } from "@/services/market/tracker/walletlist.service";

/** What the bell and its window know about the visitor's alerts. */
export interface AlertSource {
  /**
   * `signed-out`: no account, nothing to read. `loading`: the account is being
   * checked or the rules are being read. `error`: the read failed. `ready`: the
   * rules are known.
   */
  status: "signed-out" | "loading" | "error" | "ready";
  /** Whether alerts can be delivered: Telegram is their only channel today. */
  telegram: { linked: boolean; username: string | null } | null;
  /** The most rules one account may hold. */
  limit: number;
  rules: readonly AlertRule[];
  /** Asks for the rules to be read (every bell calls it; one request is made). */
  prepare: () => void;
  /** Reads them again: the Retry button and the end of the Telegram link. */
  reload: () => void;
  create: (type: AlertRuleType, params: Record<string, unknown>) => Promise<AlertRule>;
  remove: (id: string) => Promise<void>;
  /** The sign-in window. */
  connect: () => void;
  /** Said in the alert window when the data is a stand-in (the `/socle` demo). */
  demoNote?: string;
}

const AlertSourceContext = createContext<AlertSource | null>(null);

/** Replaces the real source below it: the `/socle` demo gives its fake in-memory one. */
export function AlertSourceProvider({ source, children }: { source: AlertSource; children: ReactNode }) {
  return <AlertSourceContext.Provider value={source}>{children}</AlertSourceContext.Provider>;
}

/** The real source: the account's alert rules from the API, through one shared store. */
function useRealAlertSource(): AlertSource {
  const { authenticated, login } = usePrivy();
  // Known to be signed out (Privy says so, or this browser holds no session at all): the prompt shows at once.
  const signedOut = useSignedOut();
  const status = useAlertRules((s) => s.status);
  const data = useAlertRules((s) => s.data);
  const ensureLoaded = useAlertRules((s) => s.ensureLoaded);
  const reload = useAlertRules((s) => s.reload);
  const create = useAlertRules((s) => s.create);
  const remove = useAlertRules((s) => s.remove);

  // Stable while the account is the same: bells call it from an effect, and a new function would re-run that effect on every change of the rules.
  const prepare = useCallback(() => {
    if (authenticated) void ensureLoaded();
  }, [authenticated, ensureLoaded]);

  return useMemo<AlertSource>(() => {
    const rulesStatus: AlertSource["status"] = authenticated ? (status === "ready" ? "ready" : status === "error" ? "error" : "loading") : signedOut ? "signed-out" : "loading";
    return {
      status: rulesStatus,
      telegram: authenticated ? (data?.telegram ?? null) : null,
      limit: data?.limit ?? 25,
      rules: authenticated ? (data?.rules ?? []) : [],
      prepare,
      reload: () => void reload(),
      create,
      remove,
      connect: () => login(),
    };
  }, [authenticated, signedOut, status, data, prepare, reload, create, remove, login]);
}

/** The alert source of the page: the demo's when a provider gives one, else the real one. */
export function useAlertSource(): AlertSource {
  const provided = useContext(AlertSourceContext);
  const real = useRealAlertSource();
  return provided ?? real;
}

/** The message of a failed alert call: the backend's own words when it gave some. */
export function alertErrorText(error: unknown): string {
  const data = (error as { response?: { data?: { error?: string; message?: string } } })?.response?.data;
  // An API that does not have a type yet answers with the list of the types it knows: not a sentence for a visitor.
  if (data?.error?.includes('expected one of "price_cross"')) return "This kind of alert is not available yet.";
  return data?.error || data?.message || "Something went wrong. Try again.";
}
