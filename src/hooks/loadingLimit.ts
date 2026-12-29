import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";

/**
 * How long a first read may leave its place empty before it is said to have failed, in ms. Null: no limit, the read says
 * so only once its retries are over (the pages that are not rebuilt yet). The rebuilt pages get theirs from the kit
 * (`LOADING_LIMIT_MS`, given by `ViewModeProvider`), and `useDataFetching` applies it to each of their reads.
 */
export const LoadingLimitContext = createContext<number | null>(null);

/** The reads of the page said to have failed at the limit, and still being asked. */
const overdue = new Set<symbol>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Counts a read among those while `active`. */
export function useOverdueRead(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const read = Symbol("read");
    overdue.add(read);
    tell();
    return () => {
      overdue.delete(read);
      tell();
    };
  }, [active]);
}

/** True while a read of the page is past the limit and still being asked: the failure on screen may heal without a click. */
export function useStillTrying(): boolean {
  return useSyncExternalStore(subscribe, () => overdue.size > 0, () => false);
}

/** The same limit for a wait that is not a `useDataFetching` read: true once `waiting` has lasted that long. */
export function usePastLoadingLimit(waiting: boolean): boolean {
  const limit = useContext(LoadingLimitContext);
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!waiting || limit === null) return;
    const timer = setTimeout(() => setPast(true), limit);
    return () => {
      clearTimeout(timer);
      setPast(false);
    };
  }, [waiting, limit]);
  useOverdueRead(waiting && past);
  return waiting && past;
}
