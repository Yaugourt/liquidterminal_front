import { sizeText } from "../shared/figures";
import { amountText } from "../shared/labels";

/** A quantity of the token in a figure or a tip: compact from a thousand, four significant digits under one. */
export const unitsText = (value: number): string => (value >= 1000 ? amountText(value) : sizeText(value));
/** The same on a scale: `20K`, not `20.00K`. */
export const unitsAxis = (value: number): string => unitsText(value).replace(/\.0+(?=[KMBT])/, "");
