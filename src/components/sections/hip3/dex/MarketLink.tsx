import Link from "next/link";
import { marketPath } from "../../perpetuals/market/model";

/**
 * A market of this DEX in a table: its name, linking to its Perpetuals market page. The DEX tag the kit's `MarketName`
 * adds is left out, because every row of the page is on the same DEX.
 */
export function MarketLink({ id, name }: { id: string; name?: string }) {
  const text = name ?? id.slice(id.indexOf(":") + 1);
  return (
    <Link href={marketPath(id)} className="focus-ring group/mk inline-flex min-w-0 max-w-full items-center rounded-[2px] text-inherit">
      <span className="min-w-0 truncate group-hover/mk:underline group-hover/mk:decoration-text-tertiary group-hover/mk:underline-offset-[3px]">{text}</span>
    </Link>
  );
}
