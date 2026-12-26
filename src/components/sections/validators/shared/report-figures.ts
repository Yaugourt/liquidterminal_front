import type { LargestRow, SetRow, ValidatorsBlock } from "@/services/validators";
import { nameText } from "./bits";
import { pctText } from "./format";
import type { BarRow } from "./HeadFigures";
import type { validatorsSources } from "./report";

export type Sources = ReturnType<typeof validatorsSources>;
export const REGISTER = "register of validators";
export const citeRegister = (sources: Sources, block: ValidatorsBlock<unknown>) => sources.cite("register", REGISTER, block);

/** The ten largest active validators, for the figure at the head of a Report. */
export const largestBars = (rows: readonly (LargestRow | SetRow)[]): BarRow[] =>
  rows.filter((row) => row.share !== null).slice(0, 10).map((row) => ({ id: row.validator.address, label: nameText(row.validator), parts: [{ value: row.share as number, ink: "blue" }], value: pctText(row.share) }));
