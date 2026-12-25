"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { LiquidationsPeriod, LiquidationsScope } from "@/services/perps";
import { parsePeriod, parseScope } from "./model";

/** The window and the perimeter the page shows, as the address holds them. */
export interface LiquidationsParams {
  period: LiquidationsPeriod;
  scope: LiquidationsScope;
}

/** Fired after the address bar changed by our own doing, so every reader looks at it again. */
const CHANGE_EVENT = "lt:liquidations-params";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

const KEY_SEPARATOR = "|";
const readKey = () => {
  const query = new URLSearchParams(window.location.search);
  return `${parsePeriod(query.get("period"))}${KEY_SEPARATOR}${parseScope(query.get("scope"))}`;
};

/**
 * The period and the scope of the page, from the address bar (`?period=7d&scope=hip3`), so a link opens on
 * the same figures and a reload keeps them. `initial` is what the server read from `searchParams`, for the
 * first client render to agree with it. A change rewrites the address in place (no history entry, no
 * navigation: the page stays mounted) and each (period, scope) is one read.
 */
export function useLiquidationsParams(initial: LiquidationsParams): [LiquidationsParams, (change: Partial<LiquidationsParams>) => void] {
  const serverKey = `${initial.period}${KEY_SEPARATOR}${initial.scope}`;
  const key = useSyncExternalStore(subscribe, readKey, () => serverKey);
  const params = useMemo<LiquidationsParams>(() => {
    const [period, scope] = key.split(KEY_SEPARATOR);
    return { period: parsePeriod(period), scope: parseScope(scope) };
  }, [key]);
  const change = useCallback((next: Partial<LiquidationsParams>) => {
    const url = new URL(window.location.href);
    const [period, scope] = readKey().split(KEY_SEPARATOR);
    url.searchParams.set("period", next.period ?? period);
    url.searchParams.set("scope", next.scope ?? scope);
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return [params, change];
}
