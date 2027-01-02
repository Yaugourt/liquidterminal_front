// Moved into the kit: this address goes away once every page imports it from there.
import type { ReactNode } from "react";
import { Twin as KitTwin, type TwinPart } from "@/components/socle/Twin";

export { useTwinPart as useTwin } from "@/components/socle/Twin";

export function Twin({ form, chart, table }: { form: TwinPart; chart: ReactNode; table: ReactNode }) {
  return <KitTwin part={form} chart={chart} table={table} />;
}
