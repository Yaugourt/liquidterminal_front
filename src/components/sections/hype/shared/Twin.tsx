"use client";

import type { ReactNode } from "react";
import { usePanelView } from "@/components/socle/PanelView";
import { cn } from "@/lib/utils";

// Moved into the kit: this address goes away once every page imports it from there.
export { Twin, useTwinPart, type TwinPart } from "@/components/socle/Twin";

/** A panel that, in Tables, keeps its own height beside a taller neighbour instead of being stretched to it. The other views are unchanged. */
export function OwnHeight({ children }: { children: ReactNode }) {
  const tables = usePanelView() === "tables";
  return <div className={cn("grid min-w-0 grid-cols-1", tables && "self-start")}>{children}</div>;
}
