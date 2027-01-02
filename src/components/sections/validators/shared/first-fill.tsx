import type { ReactNode } from "react";
import { StatusLine } from "@/components/socle/StatusLine";
import type { Scope, ValidatorsBlock } from "@/services/validators";
import { countText } from "./format";

/*
 * After a start on an empty store the service reads the validators and the largest stakers one by one, over hours. Meanwhile a
 * page says how far it is, in one line above its panels: in the three views and in the Report. The counts are those of the
 * answer the page already has. Once everything is read there is no line.
 */

/** Why a block made from the largest stakers is empty while none of them is read. */
const NO_STAKER = "VALIDATORS_ADDRESSES_NO_DATA";
/** Why a row of the register has no own stake. */
const OWN_NOT_READ = "VALIDATORS_OWN_NO_DATA";

/** The register for the panels that draw its own stakes: the line above them counts those read, so their legends do not say it again. */
export function saidAbove<T>(block: ValidatorsBlock<T> | null | undefined): ValidatorsBlock<T> | null {
  return block ? { ...block, reasons: block.reasons.filter((code) => code !== OWN_NOT_READ) } : null;
}

/** The register for a panel that draws none of its own stakes: with nothing else missing, that panel is whole. */
export function besidesOwn<T>(block: ValidatorsBlock<T> | null | undefined): ValidatorsBlock<T> | null {
  const rest = saidAbove(block);
  return rest?.status === "partial" && rest.reasons.length === 0 ? { ...rest, status: "ok" } : rest;
}

/** The Validators tab, where only the own stake of each validator is read one by one. */
export function ownStakesFill(read: number, all: number): ReactNode {
  if (read >= all) return null;
  return <StatusLine title={`${countText(read)} of ${countText(all)} validators read`}>The own stake of each one is read in turn, the largest first. The other figures of this page do not wait for it.</StatusLine>;
}

export interface StakersFill {
  lead: ReactNode;
  /** The blocks the line speaks for: they have no line of their own. */
  silent: readonly string[];
  /** Not one of them is read. */
  none: boolean;
}

/** A page made from the largest stakers. `block`: one that carries their scope. `made`: every block of the page made from them. */
export function stakersFill(block: ValidatorsBlock<{ scope: Scope }> | null | undefined, made: readonly string[]): StakersFill {
  const scope = block?.data?.scope;
  if (scope && scope.read < scope.addresses) {
    return { lead: <StatusLine title={`${countText(scope.read)} of the ${countText(scope.addresses)} largest stakers read`}>They are read in turn, the largest first. The figures made from them count only those read so far.</StatusLine>, silent: [], none: false };
  }
  // With another reason beside it, such as a register that is not read, the lines of the blocks say more.
  if (block?.data === null && block.reasons.length === 1 && block.reasons[0] === NO_STAKER) {
    return { lead: <StatusLine title="No large staker read yet">They are read in turn, the largest first. The panels made from them come here by themselves.</StatusLine>, silent: made, none: true };
  }
  return { lead: null, silent: [], none: false };
}
