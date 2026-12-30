import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";

/**
 * How long a first read may leave its place empty before it is said to have failed, in ms. Null: no limit, the read says
 * so only once its retries are over (the pages that are not rebuilt yet). The rebuilt pages get theirs from the kit
 * (`LOADING_LIMIT_MS`, given by `ViewModeProvider`), and `useDataFetching` applies it to each of their reads.
 */
export const LoadingLimitContext = createContext<number | null>(null);

/** The way to ask a read again: its stable `refetch`, which the panel of that read has as its Retry. It stands for the read. */
type Retry = () => unknown;

/** The reads said to have failed at the limit, and still being asked. */
const overdue = new Set<Retry>();
/** The reads a Retry of several asks again (`useRetryAll`). */
const partsOf = new WeakMap<Retry, readonly Retry[]>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Counts the read that `retry` asks again among those while `active`. */
export function useOverdueRead(active: boolean, retry: Retry): void {
  useEffect(() => {
    if (!active) return;
    overdue.add(retry);
    tell();
    return () => {
      overdue.delete(retry);
      tell();
    };
  }, [active, retry]);
}

/**
 * True while the read (or one of the reads) that this Retry asks again is past the limit and still being asked: the
 * failure on screen may heal without a click. False for a Retry that is not a read's own `refetch` nor a `useRetryAll`.
 */
export function useStillTrying(retry: Retry | undefined): boolean {
  const isTrying = () => retry !== undefined && (overdue.has(retry) || (partsOf.get(retry)?.some((part) => overdue.has(part)) ?? false));
  return useSyncExternalStore(subscribe, isTrying, () => false);
}

/** One Retry for a panel of two reads: asks both again, and the panel still knows which reads it waits for. */
export function useRetryAll(first: Retry, second: Retry): () => void {
  return useMemo(() => {
    const retry = () => {
      first();
      second();
    };
    partsOf.set(retry, [first, second]);
    return retry;
  }, [first, second]);
}

/** The same limit for a wait that is not a `useDataFetching` read: true once `waiting` has lasted that long. `retry` is the Retry its panel shows. */
export function usePastLoadingLimit(waiting: boolean, retry: Retry): boolean {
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
  useOverdueRead(waiting && past, retry);
  return waiting && past;
}
