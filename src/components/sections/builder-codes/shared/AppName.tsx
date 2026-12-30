import Link from "next/link";
import type { BuilderRow } from "@/services/builder-codes";
import { builderHref, builderLabel } from "./BuilderCell";

/** A builder beside its bar: its code or its short address, cut when it is long (whole in its title), a link to its page. */
export function AppName({ row }: { row: Pick<BuilderRow, "address" | "name"> }) {
  const label = builderLabel(row);
  return (
    <Link href={builderHref(row.address)} title={row.name.text === null ? row.address : `${label}: the builder code registered for ${row.address}`} className={`focus-ring block max-w-[168px] truncate rounded-control hover:underline max-[760px]:max-w-[116px] ${row.name.text === null ? "mono text-text-secondary" : "font-medium"}`}>
      {label}
    </Link>
  );
}
