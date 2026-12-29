import { createContext, useContext, useEffect, useState } from "react";

/**
 * How long a first read may leave its place empty before it is said to have failed, in ms. Null: no limit, the read says
 * so only once its retries are over (the pages that are not rebuilt yet). The rebuilt pages get theirs from the kit
 * (`LOADING_LIMIT_MS`, given by `ViewModeProvider`), and `useDataFetching` applies it to each of their reads.
 */
export const LoadingLimitContext = createContext<number | null>(null);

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
  return waiting && past;
}
