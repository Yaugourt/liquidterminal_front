import { DexTag } from "@/components/socle/DexTag";

/** The DEXs a row belongs to, as the kit's quiet tags in one line. */
export function DexTags({ dexes }: { dexes: readonly string[] }) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-1.5">
      {dexes.map((dex) => (
        <DexTag key={dex} className="ml-0 text-text-primary">
          {dex}
        </DexTag>
      ))}
    </span>
  );
}
