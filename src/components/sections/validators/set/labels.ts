import type { ClassKey } from "@/services/validators";

export const CLASS_LABEL: Record<ClassKey, string> = { zero: "0%", over0to2: "Over 0 to 2%", over2to3: "Over 2 to 3%", over3to5: "Over 3 to 5%", over5: "Over 5%" };
/** The class of a commission, by the bounds of the service. */
export function classOf(commission: number): ClassKey {
  const percent = Math.round(commission * 1e8) / 1e6;
  return percent <= 0 ? "zero" : percent <= 2 ? "over0to2" : percent <= 3 ? "over2to3" : percent <= 5 ? "over3to5" : "over5";
}
