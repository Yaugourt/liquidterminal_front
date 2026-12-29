"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import { readAddress, subscribeToAddress } from "./view-address";
import { VIEW_PARAM, parseViewMode, type ViewMode } from "./view-mode";

/**
 * Mode the server rendered, for the first client render to agree with it.
 * Absent (a component outside a `ViewModeProvider`) means Screen.
 */
export const ServerViewContext = createContext<ViewMode | null>(null);

export const readUrlMode = (): ViewMode => parseViewMode(readAddress(VIEW_PARAM));

/**
 * The mode of the page, from the address bar (`?view=report`), so a link to a
 * Report opens in Report and the Back button returns to Screen.
 */
export function useViewMode(): ViewMode {
  const serverMode = useContext(ServerViewContext) ?? "screen";
  return useSyncExternalStore(subscribeToAddress, readUrlMode, () => serverMode);
}
