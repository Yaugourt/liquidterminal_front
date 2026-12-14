import { cn } from "@/lib/utils";

/** The colour of a DEX beside its name: a 10 px square, as the legends draw it. */
export function DexSwatch({ className }: { className: string }) {
  return <i aria-hidden className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]", className)} />;
}
