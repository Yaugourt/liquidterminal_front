"use client";

import { useEffect, useMemo, useState } from "react";
import type { TableSort, UserVaultsQuery } from "@/services/vaults";
import { looksLikeAddress, READ_ONLY_SORTS } from "./labels";

export const FIRST_ROWS = 20;
export const MORE_ROWS = 100;
const DEBOUNCE_MS = 350;

const START: UserVaultsQuery = { window: "month", sort: "value", order: "desc", page: 1, limit: FIRST_ROWS, q: "", size: null, age: null, deposits: null, read: false, closed: false, leader: null };

export interface TableQuery {
  /** What is asked to the service: the text of the search arrives a moment after the last key. */
  query: UserVaultsQuery;
  /** The search field as typed. */
  text: string;
  setText: (text: string) => void;
  /** Changes a filter: the table goes back to its first page. */
  set: (change: Partial<UserVaultsQuery>) => void;
  setPage: (page: number) => void;
  sortBy: (sort: TableSort) => void;
  reset: () => void;
  isFiltered: boolean;
}

/** The filters, the sort and the page of the table: everything is applied by the service, so any change is a new request. */
export function useTableQuery(): TableQuery {
  const [chosen, setChosen] = useState(START);
  const [text, setText] = useState("");

  useEffect(() => {
    const q = text.trim();
    if (q === chosen.q) return;
    const timer = setTimeout(() => setChosen((current) => ({ ...current, q, page: 1 })), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, chosen.q]);

  return useMemo(() => {
    const set = (change: Partial<UserVaultsQuery>) =>
      setChosen((current) => {
        const next = { ...current, page: 1, ...change };
        // Without the columns of the vaults read, a sort on one of them has no heading left.
        return change.read === false && READ_ONLY_SORTS.has(next.sort) ? { ...next, sort: START.sort, order: START.order } : next;
      });
    return {
      query: { ...chosen, closed: chosen.closed || looksLikeAddress(chosen.q) },
      text,
      setText,
      set,
      setPage: (page) => setChosen((current) => ({ ...current, page })),
      sortBy: (sort) => set(chosen.sort === sort ? { order: chosen.order === "desc" ? "asc" : "desc" } : { sort, order: sort === "name" ? "asc" : "desc" }),
      reset: () => {
        setText("");
        setChosen((current) => ({ ...START, window: current.window, sort: current.sort, order: current.order, read: current.read, limit: current.limit }));
      },
      isFiltered: chosen.q !== "" || chosen.size !== null || chosen.age !== null || chosen.deposits !== null || chosen.leader !== null || chosen.closed,
    };
  }, [chosen, text]);
}
